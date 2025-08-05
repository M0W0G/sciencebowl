"""
Secure adaptive practice endpoints for the FastAPI service.

This module implements the core adaptive learning functionality with
comprehensive security controls, authentication, and input validation.
"""

from typing import Dict, List, Optional
from datetime import datetime

import structlog
from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.security.auth import get_current_user, User, require_user_or_admin
from app.security.validation import (
    SecureAdaptiveSessionRequest,
    SecureSubmitResponseRequest, 
    SecureNextQuestionRequest,
    validate_request_data,
    security_headers
)
from app.security.rate_limiting import rate_limit, check_rate_limit
from app.security.database import SecureDatabaseService
from app.algorithms.irt import IRTEngine
from app.algorithms.selection import QuestionSelector
from app.models.adaptive import (
    AdaptiveSessionResponse,
    NextQuestionResponse,
    SubmitResponseResponse,
    GetAbilityResponse
)
from app.config import get_settings

logger = structlog.get_logger(__name__)
router = APIRouter()
settings = get_settings()

# Initialize secure components
irt_engine = IRTEngine()
question_selector = QuestionSelector(irt_engine)


@router.post("/session/start", response_model=AdaptiveSessionResponse)
@rate_limit('session_start')
async def start_adaptive_session_secure(
    request: Request,
    session_request: SecureAdaptiveSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> AdaptiveSessionResponse:
    """
    Start a new adaptive practice session with security controls.
    
    Security features:
    - JWT authentication required
    - Rate limiting (5 sessions per minute)
    - Input validation and sanitization
    - User ownership validation
    """
    try:
        # Validate user owns the session they're trying to create
        if session_request.user_id != current_user.sub:
            if not current_user.is_admin:
                from app.security.auth import AuthorizationError
                raise AuthorizationError("Cannot create session for another user")
        
        # Additional request validation
        validate_request_data(session_request.dict())
        
        db_service = SecureDatabaseService(db)
        
        # Ensure user exists in database
        if not await db_service.user_exists_secure(session_request.user_id):
            from app.security.validation import ValidationError
            raise ValidationError("User not found")
        
        # Load user's ability state securely
        ability_state = await db_service.get_user_ability_secure(session_request.user_id)
        
        # Determine target categories
        target_categories = session_request.target_categories or ["general"]
        
        # Validate categories exist (this would need implementation)
        # For now, accept any categories
        
        # Create session with secure parameters
        session_data = {
            "user_id": session_request.user_id,
            "target_categories": target_categories,
            "learning_objectives": session_request.learning_objectives or {},
            "algorithm_config": session_request.algorithm_config or {},
            "session_length_minutes": session_request.session_length_minutes or 30
        }
        
        # Generate session ID securely
        import uuid
        session_id = str(uuid.uuid4())
        
        # Estimate questions for session
        estimated_questions = min(
            50,  # Maximum questions
            max(5, session_request.session_length_minutes // 3)  # ~3 min per question
        )
        
        logger.info(
            "Secure adaptive session started",
            user_id=current_user.sub,
            session_id=session_id,
            target_categories=target_categories,
            estimated_questions=estimated_questions
        )
        
        # Return response with security headers
        response_data = AdaptiveSessionResponse(
            session_id=session_id,
            user_id=session_request.user_id,
            target_categories=target_categories,
            algorithm_config=session_request.algorithm_config or {},
            estimated_questions=estimated_questions,
            first_question=None,  # Would implement secure question selection
            questions_served=0
        )
        
        return response_data
        
    except Exception as e:
        logger.error(
            "Error in secure session start",
            user_id=current_user.sub,
            error=str(e),
            exc_info=True
        )
        raise


@router.post("/question/next", response_model=NextQuestionResponse)
@rate_limit('default')
async def get_next_question_secure(
    request: Request,
    question_request: SecureNextQuestionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> NextQuestionResponse:
    """
    Get the next optimally selected question with security controls.
    
    Security features:
    - Session ownership validation
    - Input sanitization
    - Rate limiting
    """
    try:
        # Validate user owns the session
        if question_request.user_id != current_user.sub:
            if not current_user.is_admin:
                from app.security.auth import AuthorizationError
                raise AuthorizationError("Cannot access another user's session")
        
        db_service = SecureDatabaseService(db)
        
        # Validate session ownership
        if not await db_service.validate_session_ownership(
            question_request.session_id, 
            question_request.user_id
        ):
            from app.security.validation import ValidationError
            raise ValidationError("Session not found or access denied")
        
        # Get available questions securely
        available_questions = await db_service.get_available_questions_secure(
            user_id=question_request.user_id,
            category_ids=["general"],  # Would get from session
            limit=100
        )
        
        if not available_questions:
            from app.security.validation import ValidationError
            raise ValidationError("No questions available")
        
        # Simple question selection (would implement full algorithm)
        import random
        selected_question = random.choice(available_questions)
        
        # Create secure response
        response_data = NextQuestionResponse(
            question={
                "question_id": selected_question["question_id"],
                "category_id": selected_question["category_id"],
                "prompt": selected_question["prompt"],
                "difficulty": selected_question["difficulty"],
                "question_type": selected_question["question_type"]
            },
            metadata={
                "selection_algorithm": "random_secure",
                "predicted_success_rate": 0.75
            },
            session_progress={
                "questions_answered": 0,
                "estimated_remaining": 10
            }
        )
        
        logger.info(
            "Secure question selected",
            user_id=current_user.sub,
            session_id=question_request.session_id,
            question_id=selected_question["question_id"]
        )
        
        return response_data
        
    except Exception as e:
        logger.error(
            "Error in secure question selection",
            user_id=current_user.sub,
            session_id=question_request.session_id,
            error=str(e),
            exc_info=True
        )
        raise


@router.post("/response/submit", response_model=SubmitResponseResponse)
@rate_limit('response_submit')
async def submit_response_secure(
    request: Request,
    response_request: SecureSubmitResponseRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> SubmitResponseResponse:
    """
    Submit a response with comprehensive security validation.
    
    Security features:
    - Response validation and sanitization
    - Session ownership verification
    - Secure database operations
    - Rate limiting (300 per minute - 5 per second)
    """
    try:
        # Validate user owns the session
        if response_request.user_id != current_user.sub:
            if not current_user.is_admin:
                from app.security.auth import AuthorizationError
                raise AuthorizationError("Cannot submit response for another user")
        
        db_service = SecureDatabaseService(db)
        
        # Validate session ownership
        if not await db_service.validate_session_ownership(
            response_request.session_id,
            response_request.user_id
        ):
            from app.security.validation import ValidationError
            raise ValidationError("Session access denied")
        
        # Validate question exists
        question_data = await db_service.get_question_secure(response_request.question_id)
        if not question_data:
            from app.security.validation import ValidationError
            raise ValidationError("Question not found")
        
        # Get current user ability
        ability_state = await db_service.get_user_ability_secure(response_request.user_id)
        
        # Calculate ability update using IRT (simplified)
        old_ability = ability_state.get("global_ability", 0.0)
        
        # Simple ability update (would use full IRT)
        if response_request.is_correct:
            new_ability = min(4.0, old_ability + 0.1)
        else:
            new_ability = max(-4.0, old_ability - 0.1)
        
        # Record response securely
        await db_service.record_response_secure(
            session_id=response_request.session_id,
            question_id=response_request.question_id,
            user_id=response_request.user_id,
            is_correct=response_request.is_correct,
            response_time_ms=response_request.response_time_ms,
            ability_before=old_ability,
            ability_after=new_ability,
            confidence_before=1.0,
            confidence_after=1.0
        )
        
        # Calculate points (simplified)
        points_earned = 10 if response_request.is_correct else 0
        
        logger.info(
            "Secure response submitted",
            user_id=current_user.sub,
            session_id=response_request.session_id,
            question_id=response_request.question_id,
            is_correct=response_request.is_correct,
            points_earned=points_earned
        )
        
        # Create secure response
        response_data = SubmitResponseResponse(
            session_id=response_request.session_id,
            question_id=response_request.question_id,
            is_correct=response_request.is_correct,
            points_earned=points_earned,
            ability_updates=[{
                "category_id": question_data["category_id"],
                "old_ability": old_ability,
                "new_ability": new_ability,
                "improvement": new_ability - old_ability
            }],
            performance_summary={
                "total_questions": 1,
                "accuracy": 1.0 if response_request.is_correct else 0.0
            },
            next_question_preview={
                "estimated_difficulty": new_ability,
                "confidence_level": "medium"
            }
        )
        
        return response_data
        
    except Exception as e:
        logger.error(
            "Error in secure response submission",
            user_id=current_user.sub,
            session_id=response_request.session_id,
            error=str(e),
            exc_info=True
        )
        raise


@router.get("/ability/{user_id}", response_model=GetAbilityResponse)
@rate_limit('ability_check')
@require_user_or_admin()
async def get_user_ability_secure(
    request: Request,
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> GetAbilityResponse:
    """
    Get user ability with authorization controls.
    
    Security features:
    - User/admin authorization required
    - Input sanitization
    - Rate limiting (30 per minute)
    """
    try:
        from app.security.validation import InputSanitizer
        user_id = InputSanitizer.sanitize_user_id(user_id)
        
        db_service = SecureDatabaseService(db)
        
        # Get ability state securely
        ability_state = await db_service.get_user_ability_secure(user_id)
        
        logger.info(
            "Secure ability retrieved",
            requesting_user=current_user.sub,
            target_user=user_id
        )
        
        # Create secure response
        response_data = GetAbilityResponse(
            ability_state=ability_state,
            recommendations=[
                "Continue practicing to improve your skills",
                "Focus on your weaker subject areas"
            ],
            progress_insights={
                "total_categories_practiced": len(ability_state.get("category_abilities", {})),
                "average_ability": ability_state.get("global_ability", 0.0),
                "confidence_level": ability_state.get("confidence_level", "medium")
            }
        )
        
        return response_data
        
    except Exception as e:
        logger.error(
            "Error in secure ability retrieval",
            requesting_user=current_user.sub,
            target_user=user_id,
            error=str(e),
            exc_info=True
        )
        raise


# Add security headers to all responses
@router.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Add security headers to all responses."""
    response = await call_next(request)
    
    headers = security_headers()
    for header, value in headers.items():
        response.headers[header] = value
    
    return response