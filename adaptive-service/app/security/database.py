"""
Secure database operations for the Adaptive Practice Service.

Provides SQL injection protection, parameterized queries, and
secure database interaction patterns.
"""

from typing import Any, Dict, List, Optional, Union
import structlog
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import SQLAlchemyError

from app.security.validation import ValidationError, InputSanitizer

logger = structlog.get_logger(__name__)


class SecureDatabaseService:
    """Secure database service with SQL injection protection."""
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def execute_secure_query(
        self,
        query: str,
        params: Dict[str, Any],
        query_type: str = "SELECT"
    ) -> Any:
        """Execute a parameterized query safely."""
        try:
            # Validate parameters to prevent injection
            validated_params = self._validate_query_params(params)
            
            # Log query for audit (without sensitive data)
            logger.debug(
                "Executing database query",
                query_type=query_type,
                param_count=len(validated_params)
            )
            
            result = await self.session.execute(text(query), validated_params)
            
            if query_type.upper() in ['INSERT', 'UPDATE', 'DELETE']:
                await self.session.commit()
            
            return result
            
        except SQLAlchemyError as e:
            logger.error(
                "Database query failed",
                query_type=query_type,
                error=str(e)
            )
            await self.session.rollback()
            raise ValidationError("Database operation failed")
        except Exception as e:
            logger.error(
                "Unexpected error in database query",
                query_type=query_type,
                error=str(e),
                exc_info=True
            )
            await self.session.rollback()
            raise ValidationError("Database operation failed")
    
    def _validate_query_params(self, params: Dict[str, Any]) -> Dict[str, Any]:
        """Validate and sanitize query parameters."""
        validated = {}
        
        for key, value in params.items():
            # Validate parameter name (prevent SQL injection via param names)
            if not key.replace('_', '').isalnum():
                raise ValidationError(f"Invalid parameter name: {key}")
            
            # Validate parameter value based on type
            if isinstance(value, str):
                # Check for SQL injection attempts
                from app.security.validation import SecurityValidator
                if SecurityValidator.detect_sql_injection(value):
                    raise ValidationError(f"Invalid parameter value for {key}")
                
                # Sanitize string values
                validated[key] = InputSanitizer.sanitize_string(value, max_length=2000)
            
            elif isinstance(value, (int, float)):
                # Validate numeric ranges
                if isinstance(value, (int, float)) and abs(value) > 1e10:
                    raise ValidationError(f"Numeric value too large for {key}")
                validated[key] = value
            
            elif isinstance(value, bool):
                validated[key] = value
            
            elif isinstance(value, list):
                # Validate list contents
                if len(value) > 100:
                    raise ValidationError(f"List too long for {key}")
                
                validated_list = []
                for item in value:
                    if isinstance(item, str):
                        validated_list.append(
                            InputSanitizer.sanitize_string(item, max_length=500)
                        )
                    elif isinstance(item, (int, float, bool)):
                        validated_list.append(item)
                    else:
                        raise ValidationError(f"Invalid list item type in {key}")
                
                validated[key] = validated_list
            
            elif value is None:
                validated[key] = None
            
            else:
                raise ValidationError(f"Unsupported parameter type for {key}: {type(value)}")
        
        return validated
    
    async def user_exists_secure(self, user_id: str) -> bool:
        """Securely check if user exists."""
        user_id = InputSanitizer.sanitize_user_id(user_id)
        
        query = "SELECT 1 FROM users WHERE id = :user_id LIMIT 1"
        params = {"user_id": user_id}
        
        result = await self.execute_secure_query(query, params)
        return result.scalar() is not None
    
    async def get_user_sessions_secure(
        self,
        user_id: str,
        limit: int = 10,
        offset: int = 0
    ) -> List[Dict[str, Any]]:
        """Securely get user sessions."""
        user_id = InputSanitizer.sanitize_user_id(user_id)
        
        # Validate pagination parameters
        limit = max(1, min(100, int(limit)))  # Between 1 and 100
        offset = max(0, int(offset))
        
        query = """
            SELECT id, status, started_at, questions_served, target_categories
            FROM adaptive_sessions
            WHERE user_id = :user_id
            ORDER BY started_at DESC
            LIMIT :limit OFFSET :offset
        """
        
        params = {
            "user_id": user_id,
            "limit": limit,
            "offset": offset
        }
        
        result = await self.execute_secure_query(query, params)
        
        sessions = []
        for row in result:
            sessions.append({
                "id": row.id,
                "status": row.status,
                "started_at": row.started_at,
                "questions_served": row.questions_served,
                "target_categories": row.target_categories
            })
        
        return sessions
    
    async def validate_session_ownership(
        self,
        session_id: str,
        user_id: str
    ) -> bool:
        """Validate that session belongs to user."""
        session_id = InputSanitizer.sanitize_session_id(session_id)
        user_id = InputSanitizer.sanitize_user_id(user_id)
        
        query = """
            SELECT 1 FROM adaptive_sessions
            WHERE id = :session_id AND user_id = :user_id
            LIMIT 1
        """
        
        params = {
            "session_id": session_id,
            "user_id": user_id
        }
        
        result = await self.execute_secure_query(query, params)
        return result.scalar() is not None
    
    async def get_question_secure(self, question_id: str) -> Optional[Dict[str, Any]]:
        """Securely get question data."""
        question_id = InputSanitizer.sanitize_question_id(question_id)
        
        query = """
            SELECT q.id, q.category_id, q.difficulty, q.question_type,
                   qd.irt_difficulty, qd.discrimination_index, qd.guessing_parameter
            FROM questions q
            LEFT JOIN question_difficulties qd ON q.id = qd.question_id
            WHERE q.id = :question_id
            LIMIT 1
        """
        
        params = {"question_id": question_id}
        result = await self.execute_secure_query(query, params)
        
        row = result.first()
        if not row:
            return None
        
        return {
            "question_id": row.id,
            "category_id": row.category_id,
            "difficulty": row.difficulty,
            "question_type": row.question_type,
            "irt_difficulty": row.irt_difficulty,
            "discrimination": row.discrimination_index,
            "guessing_parameter": row.guessing_parameter
        }
    
    async def record_response_secure(
        self,
        session_id: str,
        question_id: str,
        user_id: str,
        is_correct: bool,
        response_time_ms: int,
        ability_before: float,
        ability_after: float,
        confidence_before: float,
        confidence_after: float
    ) -> None:
        """Securely record user response."""
        # Validate all inputs
        session_id = InputSanitizer.sanitize_session_id(session_id)
        question_id = InputSanitizer.sanitize_question_id(question_id)
        user_id = InputSanitizer.sanitize_user_id(user_id)
        
        # Validate numeric inputs
        if not isinstance(is_correct, bool):
            raise ValidationError("is_correct must be boolean")
        
        if not (0 <= response_time_ms <= 600000):
            raise ValidationError("Invalid response time")
        
        if not (-10.0 <= ability_before <= 10.0):
            raise ValidationError("Invalid ability_before value")
        
        if not (-10.0 <= ability_after <= 10.0):
            raise ValidationError("Invalid ability_after value")
        
        if not (0.01 <= confidence_before <= 10.0):
            raise ValidationError("Invalid confidence_before value")
        
        if not (0.01 <= confidence_after <= 10.0):
            raise ValidationError("Invalid confidence_after value")
        
        # First verify session ownership
        if not await self.validate_session_ownership(session_id, user_id):
            raise ValidationError("Session access denied")
        
        query = """
            INSERT INTO adaptive_responses
            (id, session_id, question_id, user_ability_before, response_time_ms,
             is_correct, user_ability_after, confidence_before, confidence_after,
             selection_algorithm, responded_at)
            VALUES (gen_random_uuid()::text, :session_id, :question_id, :ability_before,
                    :response_time_ms, :is_correct, :ability_after, :confidence_before,
                    :confidence_after, 'adaptive_v1', NOW())
        """
        
        params = {
            "session_id": session_id,
            "question_id": question_id,
            "ability_before": ability_before,
            "response_time_ms": response_time_ms,
            "is_correct": is_correct,
            "ability_after": ability_after,
            "confidence_before": confidence_before,
            "confidence_after": confidence_after
        }
        
        await self.execute_secure_query(query, params, "INSERT")
        
        logger.info(
            "Response recorded securely",
            session_id=session_id,
            question_id=question_id,
            is_correct=is_correct
        )
    
    async def get_user_ability_secure(self, user_id: str) -> Dict[str, Any]:
        """Securely get user ability state."""
        user_id = InputSanitizer.sanitize_user_id(user_id)
        
        query = """
            SELECT "categoryAbilities", global_ability, last_calibrated
            FROM adaptive_user_states
            WHERE user_id = :user_id
            LIMIT 1
        """
        
        params = {"user_id": user_id}
        result = await self.execute_secure_query(query, params)
        
        row = result.first()
        if not row:
            # Return default state for new user
            return {
                "user_id": user_id,
                "global_ability": 0.0,
                "category_abilities": {},
                "last_updated": None,
                "total_questions": 0,
                "confidence_level": "very_low"
            }
        
        return {
            "user_id": user_id,
            "global_ability": row.global_ability or 0.0,
            "category_abilities": row.categoryAbilities or {},
            "last_updated": row.last_calibrated,
            "total_questions": 0,  # Would need additional query
            "confidence_level": "medium"  # Would need calculation
        }
    
    async def get_available_questions_secure(
        self,
        user_id: str,
        category_ids: List[str],
        exclude_recent: Optional[List[str]] = None,
        limit: int = 100
    ) -> List[Dict[str, Any]]:
        """Securely get available questions."""
        user_id = InputSanitizer.sanitize_user_id(user_id)
        category_ids = InputSanitizer.sanitize_category_ids(category_ids)
        
        if exclude_recent:
            exclude_recent = [
                InputSanitizer.sanitize_question_id(qid) 
                for qid in exclude_recent[:50]  # Limit exclusions
            ]
        
        limit = max(1, min(500, int(limit)))  # Between 1 and 500
        
        # Build safe parameterized query
        category_placeholders = ",".join([f":cat_{i}" for i in range(len(category_ids))])
        params = {f"cat_{i}": cat_id for i, cat_id in enumerate(category_ids)}
        
        query = f"""
            SELECT DISTINCT
                q.id as question_id,
                q.category_id,
                q.prompt,
                q.answer,
                q.difficulty,
                q.question_type,
                c.name as category_name,
                qd.irt_difficulty,
                qd.discrimination_index,
                qd.guessing_parameter
            FROM questions q
            LEFT JOIN question_difficulties qd ON q.id = qd.question_id
            LEFT JOIN categories c ON q.category_id = c.id
            WHERE q.category_id IN ({category_placeholders})
              AND q.prompt IS NOT NULL
              AND q.answer IS NOT NULL
        """
        
        if exclude_recent:
            exclude_placeholders = ",".join([f":exc_{i}" for i in range(len(exclude_recent))])
            exclude_params = {f"exc_{i}": q_id for i, q_id in enumerate(exclude_recent)}
            params.update(exclude_params)
            query += f" AND q.id NOT IN ({exclude_placeholders})"
        
        query += " ORDER BY RANDOM() LIMIT :limit"
        params["limit"] = limit
        
        result = await self.execute_secure_query(query, params)
        
        questions = []
        for row in result:
            questions.append({
                "question_id": row.question_id,
                "category_id": row.category_id,
                "prompt": row.prompt,
                "answer": row.answer,
                "category_name": row.category_name,
                "difficulty": row.difficulty,
                "question_type": row.question_type,
                "irt_difficulty": row.irt_difficulty,
                "discrimination": row.discrimination_index,
                "guessing_parameter": row.guessing_parameter
            })
        
        return questions