"""
Adaptive practice endpoints for the FastAPI service.

This module implements the core adaptive learning functionality:
- Starting adaptive practice sessions
- Serving optimally selected questions  
- Processing responses and updating ability estimates
- Managing session state and progress tracking
"""

import math
from datetime import datetime, timedelta
from typing import Dict, List, Optional
from collections import defaultdict, deque

import structlog
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.cache import cache_manager
from app.models.adaptive import (
    AdaptiveSessionRequest,
    AdaptiveSessionResponse,
    NextQuestionRequest,
    NextQuestionResponse,
    SubmitResponseRequest,
    SubmitResponseResponse,
    GetAbilityRequest,
    GetAbilityResponse,
    CalibrationRequest,
    CalibrationResponse,
    SessionAnalyticsRequest,
    SessionAnalyticsResponse,
    AlgorithmPerformanceResponse,
    AbilityUpdate,
    UserAbilityState,
    SessionAnalytics,
    AlgorithmPerformanceMetrics
)
from app.models.shared import (
    QuestionMetadata,
    CategoryAbility,
    AlgorithmConfig,
    SelectionContext,
    ErrorResponse
)
from app.algorithms.irt import IRTEngine
from app.algorithms.selection import QuestionSelector, SelectionContext
from app.services.database_service import DatabaseService
from app.services.points_service import PointsService
from app.config import get_settings

logger = structlog.get_logger(__name__)
router = APIRouter()

# Global instances (initialized on startup)
irt_engine = IRTEngine()
question_selector = QuestionSelector(irt_engine)
settings = get_settings()


@router.post("/session/start", response_model=AdaptiveSessionResponse)
async def start_adaptive_session(
    request: AdaptiveSessionRequest,
    db: AsyncSession = Depends(get_db)
) -> AdaptiveSessionResponse:
    """
    Start a new adaptive practice session for a user.
    
    This endpoint:
    1. Loads user's current ability estimates
    2. Configures the adaptive algorithm
    3. Creates a new session record
    4. Selects the first optimal question
    """
    try:
        db_service = DatabaseService(db)
        
        # Validate user exists
        user_exists = await db_service.user_exists(request.user_id)
        if not user_exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        # Load user's ability state
        ability_state = await db_service.get_user_ability_state(request.user_id)
        
        # Set default algorithm config if not provided
        algorithm_config = request.algorithm_config or AlgorithmConfig()
        
        # Determine target categories
        target_categories = request.target_categories
        if not target_categories:
            # Get all available categories for user
            target_categories = await db_service.get_available_categories(request.user_id)
        
        # Validate categories exist
        valid_categories = await db_service.validate_categories(target_categories)
        if not valid_categories:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No valid categories found"
            )
        
        # Create new adaptive session
        session_id = await db_service.create_adaptive_session(
            user_id=request.user_id,
            target_categories=valid_categories,
            learning_objectives=request.learning_objectives or {},
            algorithm_config=algorithm_config.dict(),
            session_length_minutes=request.session_length_minutes
        )
        
        # Estimate number of questions for session
        estimated_questions = _estimate_session_questions(
            request.session_length_minutes or 30,
            ability_state
        )
        
        # Get first question
        first_question = await _get_next_question_for_session(
            session_id=session_id,
            user_id=request.user_id,
            ability_state=ability_state,
            target_categories=valid_categories,
            algorithm_config=algorithm_config,
            db_service=db_service
        )
        
        # Cache session context
        await _cache_session_context(
            session_id=session_id,
            user_id=request.user_id,
            ability_state=ability_state,
            target_categories=valid_categories,
            algorithm_config=algorithm_config
        )
        
        logger.info(
            "Adaptive session started",
            user_id=request.user_id,
            session_id=session_id,
            target_categories=valid_categories,
            estimated_questions=estimated_questions
        )
        
        return AdaptiveSessionResponse(
            session_id=session_id,
            user_id=request.user_id,
            target_categories=valid_categories,
            algorithm_config=algorithm_config,
            estimated_questions=estimated_questions,
            first_question=first_question
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Error starting adaptive session",
            user_id=request.user_id,
            error=str(e),
            exc_info=True
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to start adaptive session"
        )


@router.post("/question/next", response_model=NextQuestionResponse)
async def get_next_question(
    request: NextQuestionRequest,
    db: AsyncSession = Depends(get_db)
) -> NextQuestionResponse:
    """
    Get the next optimally selected question for an adaptive session.
    
    This endpoint:
    1. Loads session context and user ability state
    2. Gets available questions from database
    3. Uses adaptive algorithm to select optimal question
    4. Returns question with metadata and progress info
    """
    try:
        db_service = DatabaseService(db)
        
        # Validate session exists and belongs to user
        session = await db_service.get_adaptive_session(request.session_id, request.user_id)
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found or access denied"
            )
        
        # Check session is still active
        if session.get('status') != 'ACTIVE':
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Session is {session.get('status')}, cannot get next question"
            )
        
        # Load session context from cache or database
        context = await _load_session_context(request.session_id, request.user_id, db_service)
        
        # Get available questions for selection
        available_questions = await db_service.get_available_questions(
            user_id=request.user_id,
            category_ids=context.target_categories,
            exclude_recent=list(context.recent_questions)
        )
        
        if not available_questions:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No questions available for selection"
            )
        
        # Select next question using adaptive algorithm
        selected_question = question_selector.select_next_question(
            available_questions=available_questions,
            context=context
        )
        
        if not selected_question:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to select optimal question"
            )
        
        # Calculate predicted success rate for the selected question
        user_ability = context.category_abilities.get(selected_question.category_id)
        if user_ability:
            predicted_success_rate = irt_engine.probability_correct(
                theta=user_ability.theta,
                difficulty=selected_question.irt_difficulty or 0.0,
                discrimination=selected_question.discrimination or 1.0,
                guessing=selected_question.guessing_parameter or 0.0
            )
        else:
            predicted_success_rate = 0.5  # Default for new categories
        
        # Generate selection metadata
        selection_metadata = question_selector.get_selection_explanation(
            selected_question, context
        )
        selection_metadata["predicted_success_rate"] = predicted_success_rate
        
        # Calculate session progress
        session_progress = await _calculate_session_progress(
            request.session_id, context, db_service
        )
        
        # Update session with question served
        await db_service.increment_questions_served(request.session_id)
        
        # Update recent questions cache
        context.recent_questions.append(selected_question.question_id)
        if len(context.recent_questions) > 50:  # Keep last 50 questions to reduce repetition
            context.recent_questions.popleft()
        
        await _update_session_context_cache(request.session_id, context)
        
        logger.info(
            "Next question selected",
            user_id=request.user_id,
            session_id=request.session_id,
            question_id=selected_question.question_id,
            category=selected_question.category_id,
            difficulty=selected_question.difficulty
        )
        
        return NextQuestionResponse(
            question=selected_question,
            metadata=selection_metadata,
            session_progress=session_progress
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Error getting next question",
            user_id=request.user_id,
            session_id=request.session_id,
            error=str(e),
            exc_info=True
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get next question"
        )


@router.post("/response/submit", response_model=SubmitResponseResponse)
async def submit_response(
    request: SubmitResponseRequest,
    db: AsyncSession = Depends(get_db)
) -> SubmitResponseResponse:
    """
    Submit a response to an adaptive question and update ability estimates.
    
    This endpoint:
    1. Records the response in the database
    2. Updates user's ability estimates using IRT
    3. Calculates points earned
    4. Updates session statistics
    5. Provides performance feedback
    """
    try:
        db_service = DatabaseService(db)
        points_service = PointsService(db)
        
        # Validate session and question
        session = await db_service.get_adaptive_session(request.session_id, request.user_id)
        if not session or session.get('status') != 'ACTIVE':
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or inactive session"
            )
        
        question_metadata = await db_service.get_question_metadata(request.question_id)
        if not question_metadata:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found"
            )
        
        # Load current ability state
        ability_state = await db_service.get_user_ability_state(request.user_id)
        
        # Get current ability for question's category
        category_ability = ability_state.category_abilities.get(question_metadata.category_id)
        if not category_ability:
            # Initialize ability for new category
            category_ability = CategoryAbility(
                theta=settings.irt_default_ability,
                confidence=settings.irt_default_confidence,
                last_updated=datetime.utcnow(),
                question_count=0
            )
        
        # Calculate ability update using IRT
        old_theta = category_ability.theta
        old_confidence = category_ability.confidence
        
        new_theta, new_confidence = irt_engine.update_ability_bayesian(
            current_theta=old_theta,
            current_se=old_confidence,
            new_response=request.is_correct,
            item_difficulty=question_metadata.irt_difficulty or 0.0,
            discrimination=question_metadata.discrimination or 1.0,
            guessing=question_metadata.guessing_parameter or 0.0
        )
        
        # Create ability update record
        ability_update = AbilityUpdate(
            category_id=question_metadata.category_id,
            old_ability=old_theta,
            new_ability=new_theta,
            old_confidence=old_confidence,
            new_confidence=new_confidence,
            improvement=new_theta - old_theta
        )
        
        # Calculate points earned
        points_earned = await points_service.calculate_points_for_response(
            user_id=request.user_id,
            question_metadata=question_metadata,
            is_correct=request.is_correct,
            response_time_ms=request.response_time_ms,
            session_id=request.session_id,
            difficulty_bonus=settings.points_difficulty_bonus
        )
        
        # Record response in database
        await db_service.record_adaptive_response(
            session_id=request.session_id,
            question_id=request.question_id,
            user_ability_before=old_theta,
            question_difficulty=question_metadata.irt_difficulty or 0.0,
            response_time_ms=request.response_time_ms,
            is_correct=request.is_correct,
            user_ability_after=new_theta,
            confidence_before=old_confidence,
            confidence_after=new_confidence,
            selection_algorithm="adaptive_v1"
        )
        
        # Update user ability state
        updated_ability = CategoryAbility(
            theta=new_theta,
            confidence=new_confidence,
            last_updated=datetime.utcnow(),
            question_count=category_ability.question_count + 1
        )
        
        await db_service.update_category_ability(
            user_id=request.user_id,
            category_id=question_metadata.category_id,
            ability=updated_ability
        )
        
        # Record points transaction
        if points_earned > 0:
            await points_service.record_points_transaction(
                user_id=request.user_id,
                points=points_earned,
                reason="correct_answer",
                question_id=request.question_id,
                session_id=request.session_id
            )
        
        # Calculate current session performance
        performance_summary = await _calculate_performance_summary(
            request.session_id, db_service
        )
        
        # Generate next question preview (difficulty/category hint)
        next_question_preview = await _generate_next_question_preview(
            request.user_id, ability_state, question_metadata.category_id
        )
        
        # Update cached ability state
        ability_state.category_abilities[question_metadata.category_id] = updated_ability
        await cache_manager.set_user_ability(request.user_id, ability_state.dict())
        
        logger.info(
            "Response submitted and processed",
            user_id=request.user_id,
            session_id=request.session_id,
            question_id=request.question_id,
            is_correct=request.is_correct,
            points_earned=points_earned,
            ability_change=new_theta - old_theta
        )
        
        return SubmitResponseResponse(
            session_id=request.session_id,
            question_id=request.question_id,
            is_correct=request.is_correct,
            points_earned=points_earned,
            ability_updates=[ability_update],
            performance_summary=performance_summary,
            next_question_preview=next_question_preview
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Error submitting response",
            user_id=request.user_id,
            session_id=request.session_id,
            question_id=request.question_id,
            error=str(e),
            exc_info=True
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to submit response"
        )


@router.get("/ability/{user_id}", response_model=GetAbilityResponse)
async def get_user_ability(
    user_id: str,
    category_ids: Optional[str] = None,  # Comma-separated list
    db: AsyncSession = Depends(get_db)
) -> GetAbilityResponse:
    """
    Get current ability estimates for a user.
    
    Returns detailed ability information including confidence intervals,
    progress insights, and personalized recommendations.
    """
    try:
        db_service = DatabaseService(db)
        
        # Parse category filter
        target_categories = None
        if category_ids:
            target_categories = [cat.strip() for cat in category_ids.split(",")]
        
        # Load ability state
        ability_state = await db_service.get_user_ability_state(user_id)
        
        # Filter by requested categories if specified
        if target_categories:
            filtered_abilities = {
                cat_id: ability 
                for cat_id, ability in ability_state.category_abilities.items()
                if cat_id in target_categories
            }
            ability_state.category_abilities = filtered_abilities
        
        # Generate personalized recommendations
        recommendations = await _generate_learning_recommendations(ability_state, db_service)
        
        # Calculate progress insights
        progress_insights = await _calculate_progress_insights(user_id, ability_state, db_service)
        
        logger.info(
            "User ability retrieved",
            user_id=user_id,
            categories_count=len(ability_state.category_abilities),
            global_ability=ability_state.global_ability
        )
        
        return GetAbilityResponse(
            ability_state=ability_state,
            recommendations=recommendations,
            progress_insights=progress_insights
        )
        
    except Exception as e:
        logger.error(
            "Error getting user ability",
            user_id=user_id,
            error=str(e),
            exc_info=True
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get user ability"
        )


# Helper functions

def _estimate_session_questions(session_length_minutes: int, ability_state) -> int:
    """Estimate number of questions for a session based on length and user ability."""
    # Average 2-3 minutes per question, adjusted for user ability
    base_rate = 2.5  # minutes per question
    
    # Adjust based on confidence (higher confidence = faster)
    if ability_state.category_abilities:
        avg_confidence = sum(
            ability.confidence for ability in ability_state.category_abilities.values()
        ) / len(ability_state.category_abilities)
        
        # Lower confidence = more time needed
        confidence_factor = max(0.7, min(1.3, 2.0 / avg_confidence))
        base_rate *= confidence_factor
    
    return max(5, int(session_length_minutes / base_rate))


async def _get_next_question_for_session(
    session_id: str,
    user_id: str,
    ability_state,
    target_categories: List[str],
    algorithm_config: AlgorithmConfig,
    db_service: DatabaseService
) -> Optional[QuestionMetadata]:
    """Get the first question for a new session."""
    # Create initial selection context
    context = SelectionContext(
        user_id=user_id,
        session_id=session_id,
        category_abilities=ability_state.category_abilities,
        target_categories=target_categories,
        algorithm_config=algorithm_config,
        questions_answered=0,
        recent_questions=deque(maxlen=50),
        category_counts=defaultdict(int),
        difficulty_distribution=defaultdict(int),
        time_in_session=0
    )
    
    # Get available questions
    available_questions = await db_service.get_available_questions(
        user_id=user_id,
        category_ids=target_categories
    )
    
    if not available_questions:
        return None
    
    # Select first question
    return question_selector.select_next_question(available_questions, context)


async def _cache_session_context(
    session_id: str,
    user_id: str,
    ability_state,
    target_categories: List[str],
    algorithm_config: AlgorithmConfig
) -> None:
    """Cache session context for efficient access."""
    context_data = {
        'user_id': user_id,
        'target_categories': target_categories,
        'algorithm_config': algorithm_config.dict(),
        'category_abilities': {
            cat_id: ability.dict() 
            for cat_id, ability in ability_state.category_abilities.items()
        },
        'questions_answered': 0,
        'recent_questions': [],
        'category_counts': {},
        'difficulty_distribution': {},
        'session_start_time': datetime.utcnow().isoformat()
    }
    
    await cache_manager.set_session_context(session_id, context_data, ttl=3600)


async def _load_session_context(
    session_id: str,
    user_id: str,
    db_service: DatabaseService
) -> SelectionContext:
    """Load session context from cache or reconstruct from database."""
    # Try cache first
    cached_context = await cache_manager.get_session_context(session_id)
    
    if cached_context:
        # Reconstruct from cache
        category_abilities = {
            cat_id: CategoryAbility(**ability_data)
            for cat_id, ability_data in cached_context['category_abilities'].items()
        }
        
        context = SelectionContext(
            user_id=user_id,
            session_id=session_id,
            category_abilities=category_abilities,
            target_categories=cached_context['target_categories'],
            algorithm_config=AlgorithmConfig(**cached_context['algorithm_config']),
            questions_answered=cached_context.get('questions_answered', 0),
            recent_questions=deque(cached_context.get('recent_questions', []), maxlen=50),
            category_counts=defaultdict(int, cached_context.get('category_counts', {})),
            difficulty_distribution=defaultdict(int, cached_context.get('difficulty_distribution', {})),
            time_in_session=_calculate_session_time(cached_context.get('session_start_time'))
        )
    else:
        # Reconstruct from database
        session = await db_service.get_adaptive_session(session_id, user_id)
        ability_state = await db_service.get_user_ability_state(user_id)
        
        # Get session statistics
        session_stats = await db_service.get_session_statistics(session_id)
        
        context = SelectionContext(
            user_id=user_id,
            session_id=session_id,
            category_abilities=ability_state.category_abilities,
            target_categories=session['target_categories'],
            algorithm_config=AlgorithmConfig(**session['algorithm_config']),
            questions_answered=session_stats.get('questions_answered', 0),
            recent_questions=deque(session_stats.get('recent_questions', []), maxlen=50),
            category_counts=defaultdict(int, session_stats.get('category_counts', {})),
            difficulty_distribution=defaultdict(int, session_stats.get('difficulty_distribution', {})),
            time_in_session=session_stats.get('time_in_session', 0)
        )
        
        # Cache for future use
        await _cache_session_context(
            session_id, user_id, ability_state,
            context.target_categories, context.algorithm_config
        )
    
    return context


def _calculate_session_time(session_start_time_str: str) -> int:
    """Calculate session time in minutes from start time string."""
    try:
        start_time = datetime.fromisoformat(session_start_time_str.replace('Z', '+00:00'))
        elapsed = datetime.utcnow() - start_time.replace(tzinfo=None)
        return int(elapsed.total_seconds() / 60)
    except:
        return 0


async def _update_session_context_cache(session_id: str, context: SelectionContext) -> None:
    """Update cached session context."""
    context_data = {
        'user_id': context.user_id,
        'target_categories': context.target_categories,
        'algorithm_config': context.algorithm_config.dict(),
        'category_abilities': {
            cat_id: ability.dict() 
            for cat_id, ability in context.category_abilities.items()
        },
        'questions_answered': context.questions_answered,
        'recent_questions': list(context.recent_questions),
        'category_counts': dict(context.category_counts),
        'difficulty_distribution': dict(context.difficulty_distribution),
        'session_start_time': (datetime.utcnow() - timedelta(minutes=context.time_in_session)).isoformat()
    }
    
    await cache_manager.set_session_context(session_id, context_data, ttl=3600)


async def _calculate_session_progress(
    session_id: str,
    context: SelectionContext,
    db_service: DatabaseService
) -> Dict:
    """Calculate current session progress metrics."""
    session_stats = await db_service.get_session_statistics(session_id)
    
    return {
        'questions_answered': session_stats.get('questions_answered', 0),
        'questions_correct': session_stats.get('questions_correct', 0),
        'current_accuracy': session_stats.get('accuracy', 0.0),
        'time_elapsed_minutes': context.time_in_session,
        'estimated_remaining_questions': max(0, 10 - context.questions_answered),  # Simple estimate
        'category_distribution': dict(context.category_counts),
        'difficulty_distribution': dict(context.difficulty_distribution)
    }


async def _calculate_performance_summary(session_id: str, db_service: DatabaseService) -> Dict:
    """Calculate comprehensive performance summary for session."""
    stats = await db_service.get_session_statistics(session_id)
    
    return {
        'total_questions': stats.get('questions_answered', 0),
        'correct_answers': stats.get('questions_correct', 0),
        'accuracy': stats.get('accuracy', 0.0),
        'average_response_time': stats.get('avg_response_time', 0),
        'points_earned': stats.get('total_points', 0),
        'ability_improvements': stats.get('ability_changes', {}),
        'session_efficiency': stats.get('efficiency_score', 0.0)
    }


async def _generate_next_question_preview(
    user_id: str,
    ability_state,
    last_category_id: str
) -> Dict:
    """Generate preview of next question characteristics."""
    # Simple preview based on current ability
    category_ability = ability_state.category_abilities.get(last_category_id)
    
    if category_ability:
        # Estimate target difficulty for next question
        target_prob = 0.75  # Target success rate
        estimated_difficulty = category_ability.theta + math.log(target_prob / (1 - target_prob))
        
        return {
            'estimated_difficulty': round(estimated_difficulty, 2),
            'likely_category': last_category_id,  # Could be more sophisticated
            'confidence_level': 'high' if category_ability.confidence < 1.0 else 'medium'
        }
    
    return {'message': 'Preview not available'}


async def _generate_learning_recommendations(ability_state, db_service: DatabaseService) -> List[str]:
    """Generate personalized learning recommendations based on ability state."""
    recommendations = []
    
    if not ability_state.category_abilities:
        recommendations.append("Start with basic questions to establish your ability level")
        return recommendations
    
    # Find strongest and weakest categories
    abilities = [(cat, ability.theta) for cat, ability in ability_state.category_abilities.items()]
    abilities.sort(key=lambda x: x[1])
    
    if len(abilities) >= 2:
        weakest_cat, weakest_score = abilities[0]
        strongest_cat, strongest_score = abilities[-1]
        
        if strongest_score - weakest_score > 1.0:
            recommendations.append(f"Focus on {weakest_cat} to improve your weakest area")
        
        if weakest_score > 0.5:
            recommendations.append("Consider attempting harder questions to challenge yourself")
    
    # Check for high uncertainty categories
    uncertain_categories = [
        cat for cat, ability in ability_state.category_abilities.items()
        if ability.confidence > 1.5
    ]
    
    if uncertain_categories:
        recommendations.append(f"Practice more in {uncertain_categories[0]} to improve measurement precision")
    
    if not recommendations:
        recommendations.append("Continue practicing to maintain and improve your skills")
    
    return recommendations


async def _calculate_progress_insights(
    user_id: str,
    ability_state,
    db_service: DatabaseService
) -> Dict:
    """Calculate detailed progress insights for user."""
    # Get historical data for trends
    historical_data = await db_service.get_user_progress_history(user_id, days=30)
    
    insights = {
        'total_categories_practiced': len(ability_state.category_abilities),
        'average_ability': sum(a.theta for a in ability_state.category_abilities.values()) / len(ability_state.category_abilities) if ability_state.category_abilities else 0,
        'most_confident_category': None,
        'least_confident_category': None,
        'recent_improvement_trend': 'stable',  # Could be calculated from historical data
        'practice_consistency': 'regular'  # Could be calculated from session frequency
    }
    
    if ability_state.category_abilities:
        # Find most/least confident categories
        confidence_sorted = sorted(
            ability_state.category_abilities.items(),
            key=lambda x: x[1].confidence
        )
        insights['most_confident_category'] = confidence_sorted[0][0]
        insights['least_confident_category'] = confidence_sorted[-1][0]
    
    return insights