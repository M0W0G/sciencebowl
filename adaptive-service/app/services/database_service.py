"""
Database service for the Adaptive Practice Service.

Handles all database operations using SQLAlchemy with the shared PostgreSQL database.
"""

from typing import List, Dict, Optional, Any
from datetime import datetime
import json

import structlog
from sqlalchemy import text, select, update, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import SQLAlchemyError

from app.models.shared import QuestionMetadata, CategoryAbility, Difficulty
from app.models.adaptive import UserAbilityState

logger = structlog.get_logger(__name__)


class DatabaseService:
    """Service for handling database operations."""
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def user_exists(self, user_id: str) -> bool:
        """Check if user exists in database."""
        try:
            result = await self.session.execute(
                text("SELECT 1 FROM users WHERE id = :user_id"),
                {"user_id": user_id}
            )
            return result.scalar() is not None
        except Exception as e:
            logger.error("Error checking user existence", user_id=user_id, error=str(e))
            return False
    
    async def ensure_user_exists(self, user_id: str) -> None:
        """Ensure user exists in database, create if not."""
        try:
            if not await self.user_exists(user_id):
                # Create user with minimal required fields
                await self.session.execute(
                    text("""
                        INSERT INTO users (id, email, name, created_at, updated_at)
                        VALUES (:user_id, :email, :name, NOW(), NOW())
                        ON CONFLICT (id) DO NOTHING
                    """),
                    {
                        "user_id": user_id,
                        "email": f"{user_id}@example.com",  # Placeholder email
                        "name": "Adaptive Practice User"  # Default name
                    }
                )
                await self.session.commit()
                logger.info("Created user for adaptive practice", user_id=user_id)
        except Exception as e:
            logger.error("Error ensuring user exists", user_id=user_id, error=str(e))
            raise
    
    async def get_user_ability_state(self, user_id: str) -> UserAbilityState:
        """Get user's ability state, creating if not exists."""
        try:
            # Get adaptive user state
            result = await self.session.execute(
                text("""
                    SELECT "categoryAbilities", global_ability, last_calibrated
                    FROM adaptive_user_states
                    WHERE user_id = :user_id
                """),
                {"user_id": user_id}
            )
            row = result.first()
            
            if row:
                # Parse JSON category abilities
                category_abilities = {}
                if row[0]:  # categoryAbilities column
                    # Handle case where categoryAbilities might already be a dict or JSON string
                    abilities_data = row[0]
                    if isinstance(abilities_data, str):
                        abilities_dict = json.loads(abilities_data)
                    else:
                        abilities_dict = abilities_data
                    
                    for cat_id, ability_data in abilities_dict.items():
                        category_abilities[cat_id] = CategoryAbility(
                            theta=ability_data['theta'],
                            confidence=ability_data['confidence'],
                            last_updated=datetime.fromisoformat(ability_data['last_updated']),
                            question_count=ability_data['question_count']
                        )
                
                # Calculate total questions from category abilities
                total_questions = sum(ability.question_count for ability in category_abilities.values())
                
                # Determine confidence level based on total questions
                if total_questions < 10:
                    confidence_level = "very_low"
                elif total_questions < 50:
                    confidence_level = "low"
                elif total_questions < 100:
                    confidence_level = "medium"
                elif total_questions < 500:
                    confidence_level = "high"
                else:
                    confidence_level = "very_high"
                
                # Calculate global ability as average of category abilities
                global_ability = (
                    sum(ability.theta for ability in category_abilities.values()) / len(category_abilities)
                    if category_abilities else 0.0
                )
                
                return UserAbilityState(
                    user_id=user_id,
                    global_ability=global_ability,
                    category_abilities=category_abilities,
                    last_updated=row.last_calibrated,
                    total_questions=total_questions,
                    confidence_level=confidence_level
                )
            else:
                # Create new ability state
                await self.session.execute(
                    text("""
                        INSERT INTO adaptive_user_states (id, user_id, "categoryAbilities", global_ability, updated_at)
                        VALUES (gen_random_uuid()::text, :user_id, :abilities, :global, CURRENT_TIMESTAMP)
                    """),
                    {
                        "user_id": user_id,
                        "abilities": json.dumps({}),
                        "global": 0.0
                    }
                )
                await self.session.commit()
                
                return UserAbilityState(
                    user_id=user_id,
                    global_ability=0.0,
                    category_abilities={},
                    last_updated=datetime.utcnow(),
                    total_questions=0,
                    confidence_level="very_low"
                )
                
        except Exception as e:
            logger.error("Error getting user ability state", user_id=user_id, error=str(e))
            await self.session.rollback()  # Rollback failed transaction
            # Return default state on error
            return UserAbilityState(
                user_id=user_id,
                global_ability=0.0,
                category_abilities={},
                last_updated=datetime.utcnow(),
                total_questions=0,
                confidence_level="very_low"
            )
    
    async def get_available_categories(self, user_id: str) -> List[str]:
        """Get all available categories including subcategories."""
        try:
            result = await self.session.execute(
                text("SELECT id FROM categories")  # Get all categories, not just top-level
            )
            return [row[0] for row in result]
        except Exception as e:
            logger.error("Error getting available categories", error=str(e))
            return []
    
    async def validate_categories(self, category_ids: List[str]) -> List[str]:
        """Validate category IDs exist."""
        try:
            placeholders = ",".join([f":cat_{i}" for i in range(len(category_ids))])
            params = {f"cat_{i}": cat_id for i, cat_id in enumerate(category_ids)}
            
            # First try exact name matches
            result = await self.session.execute(
                text(f"SELECT id FROM categories WHERE name IN ({placeholders})"),
                params
            )
            exact_matches = [row[0] for row in result]
            
            # If we found exact matches, return them
            if exact_matches:
                return exact_matches
            
            # Otherwise, try partial matches for broader category inclusion
            like_placeholders = " OR ".join([f"name ILIKE :like_cat_{i}" for i in range(len(category_ids))])
            like_params = {f"like_cat_{i}": f"%{cat_id}%" for i, cat_id in enumerate(category_ids)}
            
            result = await self.session.execute(
                text(f"SELECT id FROM categories WHERE {like_placeholders}"),
                like_params
            )
            return [row[0] for row in result]
        except Exception as e:
            logger.error("Error validating categories", error=str(e))
            await self.session.rollback()  # Rollback failed transaction
            return []
    
    async def create_adaptive_session(
        self,
        user_id: str,
        target_categories: List[str],
        learning_objectives: Dict,
        algorithm_config: Dict,
        session_length_minutes: int
    ) -> str:
        """Create new adaptive session."""
        try:
            result = await self.session.execute(
                text("""
                    INSERT INTO adaptive_sessions 
                    (id, user_id, target_categories, learning_objectives, algorithm_config)
                    VALUES (gen_random_uuid()::text, :user_id, :categories, :objectives, :config)
                    RETURNING id
                """),
                {
                    "user_id": user_id,
                    "categories": target_categories,
                    "objectives": json.dumps(learning_objectives),
                    "config": json.dumps(algorithm_config)
                }
            )
            session_id = result.scalar()
            await self.session.commit()
            return session_id
            
        except Exception as e:
            logger.error("Error creating adaptive session", user_id=user_id, error=str(e))
            raise
    
    async def get_available_questions(
        self,
        user_id: str,
        category_ids: List[str],
        exclude_recent: List[str] = None
    ) -> List[QuestionMetadata]:
        """Get available questions for selection."""
        try:
            # Build query
            placeholders = ",".join([f":cat_{i}" for i in range(len(category_ids))])
            params = {f"cat_{i}": cat_id for i, cat_id in enumerate(category_ids)}
            params["user_id"] = user_id
            
            # Base query - include prompt and answer for complete question data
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
                WHERE q.category_id IN ({placeholders})
                  AND q.prompt IS NOT NULL
                  AND q.answer IS NOT NULL
            """
            
            # Add exclusion for recent questions
            if exclude_recent:
                exclude_placeholders = ",".join([f":exc_{i}" for i in range(len(exclude_recent))])
                exclude_params = {f"exc_{i}": q_id for i, q_id in enumerate(exclude_recent)}
                params.update(exclude_params)
                query += f" AND q.id NOT IN ({exclude_placeholders})"
            
            query += " LIMIT 1000"  # Increased limit to access more questions
            
            result = await self.session.execute(text(query), params)
            
            questions = []
            for row in result:
                questions.append(QuestionMetadata(
                    question_id=row.question_id,
                    category_id=row.category_id,
                    prompt=row.prompt,
                    answer=row.answer,
                    category_name=row.category_name,
                    difficulty=Difficulty(row.difficulty),
                    question_type=row.question_type,
                    irt_difficulty=row.irt_difficulty,
                    discrimination=row.discrimination_index,
                    guessing_parameter=row.guessing_parameter
                ))
            
            logger.info(f"Retrieved {len(questions)} questions for categories {category_ids}")
            return questions
            
        except Exception as e:
            logger.error("Error getting available questions", user_id=user_id, error=str(e))
            return []
    
    async def get_adaptive_session(self, session_id: str, user_id: str) -> Optional[Dict]:
        """Get adaptive session details."""
        try:
            result = await self.session.execute(
                text("""
                    SELECT id, user_id, status, target_categories, learning_objectives,
                           algorithm_config, questions_served, started_at
                    FROM adaptive_sessions
                    WHERE id = :session_id AND user_id = :user_id
                """),
                {"session_id": session_id, "user_id": user_id}
            )
            row = result.first()
            
            if row:
                # Handle JSON fields that might already be parsed
                learning_objectives = row.learning_objectives
                if isinstance(learning_objectives, str):
                    learning_objectives = json.loads(learning_objectives)
                
                algorithm_config = row.algorithm_config
                if isinstance(algorithm_config, str):
                    algorithm_config = json.loads(algorithm_config)
                
                return {
                    "id": row.id,
                    "user_id": row.user_id,
                    "status": row.status,
                    "target_categories": row.target_categories,
                    "learning_objectives": learning_objectives,
                    "algorithm_config": algorithm_config,
                    "questions_served": row.questions_served,
                    "started_at": row.started_at
                }
            
            return None
            
        except Exception as e:
            logger.error("Error getting adaptive session", session_id=session_id, error=str(e))
            return None
    
    async def increment_questions_served(self, session_id: str) -> None:
        """Increment questions served counter."""
        try:
            await self.session.execute(
                text("""
                    UPDATE adaptive_sessions
                    SET questions_served = questions_served + 1,
                        last_activity = NOW()
                    WHERE id = :session_id
                """),
                {"session_id": session_id}
            )
            await self.session.commit()
            
        except Exception as e:
            logger.error("Error incrementing questions served", session_id=session_id, error=str(e))
    
    async def get_question_metadata(self, question_id: str) -> Optional[QuestionMetadata]:
        """Get question metadata."""
        try:
            result = await self.session.execute(
                text("""
                    SELECT q.id, q.category_id, q.difficulty, q.question_type,
                           qd.irt_difficulty, qd.discrimination_index, qd.guessing_parameter
                    FROM questions q
                    LEFT JOIN question_difficulties qd ON q.id = qd.question_id
                    WHERE q.id = :question_id
                """),
                {"question_id": question_id}
            )
            row = result.first()
            
            if row:
                return QuestionMetadata(
                    question_id=row.id,
                    category_id=row.category_id,
                    difficulty=Difficulty(row.difficulty),
                    question_type=row.question_type,
                    irt_difficulty=row.irt_difficulty,
                    discrimination=row.discrimination_index,
                    guessing_parameter=row.guessing_parameter
                )
            
            return None
            
        except Exception as e:
            logger.error("Error getting question metadata", question_id=question_id, error=str(e))
            return None
    
    async def record_adaptive_response(
        self,
        session_id: str,
        question_id: str,
        user_ability_before: float,
        question_difficulty: float,
        response_time_ms: int,
        is_correct: bool,
        user_ability_after: float,
        confidence_before: float,
        confidence_after: float,
        selection_algorithm: str
    ) -> None:
        """Record adaptive response."""
        try:
            await self.session.execute(
                text("""
                    INSERT INTO adaptive_responses
                    (id, session_id, question_id, user_ability_before, question_difficulty,
                     response_time_ms, is_correct, user_ability_after,
                     confidence_before, confidence_after, selection_algorithm)
                    VALUES (gen_random_uuid()::text, :session_id, :question_id, :ability_before, :difficulty,
                            :time_ms, :correct, :ability_after,
                            :conf_before, :conf_after, :algorithm)
                """),
                {
                    "session_id": session_id,
                    "question_id": question_id,
                    "ability_before": user_ability_before,
                    "difficulty": question_difficulty,
                    "time_ms": response_time_ms,
                    "correct": is_correct,
                    "ability_after": user_ability_after,
                    "conf_before": confidence_before,
                    "conf_after": confidence_after,
                    "algorithm": selection_algorithm
                }
            )
            
            # Update question response count and check for recalibration
            await self.update_question_response_count(question_id)
            await self.session.commit()
            
        except Exception as e:
            logger.error("Error recording adaptive response", session_id=session_id, error=str(e))
            raise
    
    async def update_question_response_count(self, question_id: str) -> None:
        """Update question response count and trigger recalibration if needed."""
        try:
            # Update response count
            result = await self.session.execute(
                text("""
                    UPDATE question_difficulties 
                    SET response_count = response_count + 1,
                        updated_at = NOW()
                    WHERE question_id = :question_id
                    RETURNING response_count
                """),
                {"question_id": question_id}
            )
            
            row = result.first()
            if row and row[0] % 10 == 0 and row[0] >= 10:
                # Question needs recalibration - trigger via API call to Next.js
                await self.trigger_question_recalibration(question_id)
                logger.info(f"Triggered recalibration for question {question_id} with {row[0]} responses")
            
        except Exception as e:
            logger.error("Error updating question response count", question_id=question_id, error=str(e))
    
    async def trigger_question_recalibration(self, question_id: str) -> None:
        """Trigger question recalibration via API call to main application."""
        try:
            import aiohttp
            
            # Get the main application URL from environment or use default
            main_app_url = os.getenv("MAIN_APP_URL", "http://localhost:3000")
            
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{main_app_url}/api/internal/calibration/trigger",
                    json={"questionId": question_id},
                    headers={"Content-Type": "application/json"},
                    timeout=aiohttp.ClientTimeout(total=5)
                ) as response:
                    if response.status != 200:
                        logger.warning(f"Failed to trigger recalibration: {response.status}")
                        
        except Exception as e:
            logger.warning("Could not trigger recalibration", question_id=question_id, error=str(e))
            # Don't raise - this is not critical for the main flow
    
    async def update_category_ability(
        self,
        user_id: str,
        category_id: str,
        ability: CategoryAbility
    ) -> None:
        """Update user's category ability."""
        try:
            # Get current abilities
            result = await self.session.execute(
                text("SELECT \"categoryAbilities\" FROM adaptive_user_states WHERE user_id = :user_id"),
                {"user_id": user_id}
            )
            row = result.first()
            
            if row:
                # Handle case where categoryAbilities might already be a dict or JSON string
                abilities_data = row[0]
                if isinstance(abilities_data, str):
                    abilities = json.loads(abilities_data) if abilities_data else {}
                else:
                    abilities = abilities_data if abilities_data else {}
                
                abilities[category_id] = {
                    "theta": ability.theta,
                    "confidence": ability.confidence,
                    "last_updated": ability.last_updated.isoformat(),
                    "question_count": ability.question_count
                }
                
                await self.session.execute(
                    text("""
                        UPDATE adaptive_user_states
                        SET "categoryAbilities" = :abilities,
                            last_calibrated = NOW()
                        WHERE user_id = :user_id
                    """),
                    {
                        "user_id": user_id,
                        "abilities": json.dumps(abilities)
                    }
                )
                await self.session.commit()
                
        except Exception as e:
            logger.error("Error updating category ability", user_id=user_id, error=str(e))
            raise
    
    async def get_session_statistics(self, session_id: str) -> Dict:
        """Get session statistics."""
        try:
            result = await self.session.execute(
                text("""
                    SELECT 
                        COUNT(*) as questions_answered,
                        SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) as questions_correct,
                        AVG(response_time_ms) as avg_response_time,
                        SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::float / 
                            NULLIF(COUNT(*), 0) as accuracy
                    FROM adaptive_responses
                    WHERE session_id = :session_id
                """),
                {"session_id": session_id}
            )
            row = result.first()
            
            if row:
                return {
                    "questions_answered": row.questions_answered or 0,
                    "questions_correct": row.questions_correct or 0,
                    "avg_response_time": row.avg_response_time or 0,
                    "accuracy": row.accuracy or 0.0
                }
            
            return {
                "questions_answered": 0,
                "questions_correct": 0,
                "avg_response_time": 0,
                "accuracy": 0.0
            }
            
        except Exception as e:
            logger.error("Error getting session statistics", session_id=session_id, error=str(e))
            return {
                "questions_answered": 0,
                "questions_correct": 0,
                "avg_response_time": 0,
                "accuracy": 0.0
            }
    
    async def get_user_progress_history(self, user_id: str, days: int = 30) -> List[Dict]:
        """Get user progress history."""
        try:
            query = f"""
                SELECT 
                    DATE(responded_at) as date,
                    category_id,
                    AVG(user_ability_after) as avg_ability,
                    COUNT(*) as questions_answered,
                    SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) as correct_answers
                FROM adaptive_responses ar
                JOIN adaptive_sessions asess ON ar.session_id = asess.id
                JOIN questions q ON ar.question_id = q.id
                WHERE asess.user_id = :user_id
                    AND ar.responded_at >= NOW() - INTERVAL '{days} days'
                GROUP BY DATE(responded_at), category_id
                ORDER BY date DESC
            """
            result = await self.session.execute(
                text(query),
                {"user_id": user_id}
            )
            
            return [dict(row._mapping) for row in result]
            
        except Exception as e:
            logger.error("Error getting user progress history", user_id=user_id, error=str(e))
            return []