"""
Points calculation and management service.

Handles all points-related operations including:
- Calculating points for correct/incorrect answers
- Streak bonuses
- Daily goals
- Leaderboard updates
"""

from typing import Dict, Optional, List
from datetime import datetime, timedelta
import json

import structlog
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.shared import Difficulty

logger = structlog.get_logger(__name__)


class PointsService:
    """Service for handling points calculations and transactions."""
    
    # Base points by difficulty
    BASE_POINTS = {
        Difficulty.EASY: 10,
        Difficulty.MEDIUM: 20,
        Difficulty.HARD: 30,
        Difficulty.VERY_HARD: 50
    }
    
    # Multipliers for various conditions
    STREAK_MULTIPLIERS = {
        3: 1.1,    # 10% bonus for 3+ streak
        5: 1.25,   # 25% bonus for 5+ streak
        10: 1.5,   # 50% bonus for 10+ streak
        20: 2.0    # 100% bonus for 20+ streak
    }
    
    # Time-based multipliers (response time in ms)
    TIME_MULTIPLIERS = {
        5000: 1.5,   # Under 5 seconds: 50% bonus
        10000: 1.25, # Under 10 seconds: 25% bonus
        20000: 1.1,  # Under 20 seconds: 10% bonus
        30000: 1.0   # Under 30 seconds: normal points
    }
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def calculate_points(
        self,
        difficulty: Difficulty,
        response_time_ms: int,
        streak_count: int = 0,
        is_adaptive: bool = True,
        theta_difference: Optional[float] = None
    ) -> Dict[str, any]:
        """
        Calculate points for a correct answer.
        
        Args:
            difficulty: Question difficulty level
            response_time_ms: Time taken to answer in milliseconds
            streak_count: Current correct answer streak
            is_adaptive: Whether this is from adaptive practice
            theta_difference: Difference between user ability and question difficulty
            
        Returns:
            Dictionary with points breakdown
        """
        try:
            # Base points
            base_points = self.BASE_POINTS.get(difficulty, 10)
            
            # Time multiplier
            time_multiplier = 1.0
            for time_threshold, multiplier in sorted(self.TIME_MULTIPLIERS.items()):
                if response_time_ms <= time_threshold:
                    time_multiplier = multiplier
                    break
            
            # Streak multiplier
            streak_multiplier = 1.0
            for streak_threshold, multiplier in sorted(self.STREAK_MULTIPLIERS.items(), reverse=True):
                if streak_count >= streak_threshold:
                    streak_multiplier = multiplier
                    break
            
            # Adaptive difficulty multiplier (harder questions worth more)
            adaptive_multiplier = 1.0
            if is_adaptive and theta_difference is not None:
                # If question is harder than user ability, give bonus
                if theta_difference < -0.5:  # Question much harder
                    adaptive_multiplier = 1.5
                elif theta_difference < 0:   # Question somewhat harder
                    adaptive_multiplier = 1.25
            
            # Calculate total points
            total_multiplier = time_multiplier * streak_multiplier * adaptive_multiplier
            total_points = int(base_points * total_multiplier)
            
            # Build breakdown
            breakdown = {
                "base_points": base_points,
                "time_multiplier": time_multiplier,
                "time_bonus": int(base_points * (time_multiplier - 1)),
                "streak_multiplier": streak_multiplier,
                "streak_bonus": int(base_points * (streak_multiplier - 1)),
                "adaptive_multiplier": adaptive_multiplier,
                "adaptive_bonus": int(base_points * (adaptive_multiplier - 1)),
                "total_multiplier": total_multiplier,
                "total_points": total_points
            }
            
            logger.info(
                "Calculated points",
                difficulty=difficulty.value,
                response_time_ms=response_time_ms,
                streak=streak_count,
                total_points=total_points
            )
            
            return breakdown
            
        except Exception as e:
            logger.error("Error calculating points", error=str(e))
            # Return minimum points on error
            return {
                "base_points": 10,
                "total_points": 10,
                "error": str(e)
            }
    
    async def award_points(
        self,
        user_id: str,
        points: int,
        reason: str,
        category_id: Optional[str] = None,
        question_id: Optional[str] = None,
        session_id: Optional[str] = None,
        metadata: Optional[Dict] = None
    ) -> str:
        """
        Award points to a user and create transaction record.
        
        Returns:
            Transaction ID
        """
        try:
            # Create points transaction
            result = await self.session.execute(
                text("""
                    INSERT INTO points_transactions
                    (id, user_id, points, reason, category_id, question_id, session_id, metadata)
                    VALUES (gen_random_uuid()::text, :user_id, :points, :reason, :category_id, :question_id, :session_id, :metadata)
                    RETURNING id
                """),
                {
                    "user_id": user_id,
                    "points": points,
                    "reason": reason,
                    "category_id": category_id,
                    "question_id": question_id,
                    "session_id": session_id,
                    "metadata": json.dumps(metadata or {})
                }
            )
            transaction_id = result.scalar()
            
            # Update leaderboards asynchronously (in real system, this would be a background job)
            # Temporarily disabled to fix core functionality
            # await self._update_leaderboards(user_id, points, category_id)
            
            await self.session.commit()
            
            logger.info(
                "Awarded points",
                user_id=user_id,
                points=points,
                reason=reason,
                transaction_id=transaction_id
            )
            
            return transaction_id
            
        except Exception as e:
            logger.error("Error awarding points", user_id=user_id, error=str(e))
            raise
    
    async def calculate_points_for_response(
        self,
        user_id: str,
        question_metadata,
        is_correct: bool,
        response_time_ms: int,
        session_id: str,
        difficulty_bonus: float = 1.0
    ) -> int:
        """
        Calculate points for an adaptive response.
        
        Args:
            user_id: User ID
            question_metadata: Question metadata object
            is_correct: Whether the response was correct
            response_time_ms: Response time in milliseconds
            difficulty_bonus: Additional difficulty multiplier
            
        Returns:
            Points earned (0 if incorrect)
        """
        if not is_correct:
            return 0
        
        try:
            # Get current streak for this user
            streak_count = await self.get_user_streak(user_id, session_id)
            
            # Calculate points using existing method
            points_breakdown = await self.calculate_points(
                difficulty=question_metadata.difficulty,
                response_time_ms=response_time_ms,
                streak_count=streak_count,
                is_adaptive=True,
                theta_difference=question_metadata.irt_difficulty
            )
            
            # Apply difficulty bonus
            final_points = int(points_breakdown["total_points"] * difficulty_bonus)
            
            logger.info(
                "Calculated response points",
                user_id=user_id,
                question_id=question_metadata.question_id,
                is_correct=is_correct,
                final_points=final_points
            )
            
            return final_points
            
        except Exception as e:
            logger.error("Error calculating response points", user_id=user_id, error=str(e))
            return 0
    
    async def record_points_transaction(
        self,
        user_id: str,
        points: int,
        reason: str,
        question_id: Optional[str] = None,
        session_id: Optional[str] = None
    ) -> str:
        """Record a points transaction - wrapper around award_points."""
        return await self.award_points(
            user_id=user_id,
            points=points,
            reason=reason,
            question_id=question_id,
            session_id=session_id
        )

    async def get_user_streak(self, user_id: str, session_id: str) -> int:
        """Get current streak count for user in session."""
        try:
            result = await self.session.execute(
                text("""
                    SELECT COUNT(*) as streak
                    FROM adaptive_responses
                    WHERE session_id = :session_id
                        AND is_correct = true
                        AND responded_at > (
                            SELECT COALESCE(MAX(responded_at), '1970-01-01'::timestamp)
                            FROM adaptive_responses
                            WHERE session_id = :session_id
                                AND is_correct = false
                        )
                """),
                {"session_id": session_id}
            )
            row = result.first()
            return row.streak if row else 0
            
        except Exception as e:
            logger.error("Error getting user streak", user_id=user_id, error=str(e))
            return 0
    
    async def get_user_points(
        self,
        user_id: str,
        period: Optional[str] = None,
        category_id: Optional[str] = None
    ) -> Dict:
        """Get user's total points for a period."""
        try:
            # Build query based on parameters
            query = """
                SELECT 
                    SUM(points) as total_points,
                    COUNT(*) as transaction_count,
                    MAX(created_at) as last_earned
                FROM points_transactions
                WHERE user_id = :user_id
            """
            params = {"user_id": user_id}
            
            # Add period filter
            if period:
                period_start = self._get_period_start(period)
                query += " AND created_at >= :period_start"
                params["period_start"] = period_start
            
            # Add category filter
            if category_id:
                query += " AND category_id = :category_id"
                params["category_id"] = category_id
            
            result = await self.session.execute(text(query), params)
            row = result.first()
            
            if row and row.total_points:
                return {
                    "total_points": row.total_points,
                    "transaction_count": row.transaction_count,
                    "last_earned": row.last_earned,
                    "period": period,
                    "category_id": category_id
                }
            
            return {
                "total_points": 0,
                "transaction_count": 0,
                "last_earned": None,
                "period": period,
                "category_id": category_id
            }
            
        except Exception as e:
            logger.error("Error getting user points", user_id=user_id, error=str(e))
            return {"total_points": 0, "error": str(e)}
    
    async def check_daily_goals(self, user_id: str) -> Dict:
        """Check if user has met daily goals and award bonus points."""
        try:
            # Get today's activity
            today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
            
            result = await self.session.execute(
                text("""
                    SELECT 
                        COUNT(DISTINCT ar.question_id) as questions_answered,
                        SUM(CASE WHEN ar.is_correct THEN 1 ELSE 0 END) as correct_answers,
                        COUNT(DISTINCT ases.id) as sessions_completed
                    FROM adaptive_responses ar
                    JOIN adaptive_sessions ases ON ar.session_id = ases.id
                    WHERE ases.user_id = :user_id
                        AND ar.responded_at >= :today_start
                """),
                {"user_id": user_id, "today_start": today_start}
            )
            row = result.first()
            
            goals_met = []
            total_bonus = 0
            
            # Check various daily goals
            if row:
                # Goal 1: Answer 20 questions
                if row.questions_answered >= 20:
                    goals_met.append("daily_20_questions")
                    total_bonus += 50
                
                # Goal 2: Get 15 correct answers
                if row.correct_answers >= 15:
                    goals_met.append("daily_15_correct")
                    total_bonus += 75
                
                # Goal 3: Complete 3 sessions
                if row.sessions_completed >= 3:
                    goals_met.append("daily_3_sessions")
                    total_bonus += 100
            
            # Award bonus points if any goals met
            if total_bonus > 0:
                await self.award_points(
                    user_id=user_id,
                    points=total_bonus,
                    reason="daily_goals",
                    metadata={
                        "goals_met": goals_met,
                        "date": today_start.isoformat()
                    }
                )
            
            return {
                "goals_met": goals_met,
                "bonus_points": total_bonus,
                "stats": {
                    "questions_answered": row.questions_answered if row else 0,
                    "correct_answers": row.correct_answers if row else 0,
                    "sessions_completed": row.sessions_completed if row else 0
                }
            }
            
        except Exception as e:
            logger.error("Error checking daily goals", user_id=user_id, error=str(e))
            return {"goals_met": [], "bonus_points": 0, "error": str(e)}
    
    async def _update_leaderboards(
        self,
        user_id: str,
        points: int,
        category_id: Optional[str]
    ) -> None:
        """Update leaderboard entries for user."""
        try:
            # Update for each period
            for period in ["daily", "weekly", "monthly", "all_time"]:
                period_start, period_end = self._get_period_bounds(period)
                
                # Update global leaderboard
                await self._upsert_leaderboard_entry(
                    user_id=user_id,
                    category_id=None,
                    period=period,
                    period_start=period_start,
                    period_end=period_end,
                    points_delta=points
                )
                
                # Update category leaderboard if applicable
                if category_id:
                    await self._upsert_leaderboard_entry(
                        user_id=user_id,
                        category_id=category_id,
                        period=period,
                        period_start=period_start,
                        period_end=period_end,
                        points_delta=points
                    )
                    
        except Exception as e:
            logger.error("Error updating leaderboards", user_id=user_id, error=str(e))
    
    async def _upsert_leaderboard_entry(
        self,
        user_id: str,
        category_id: Optional[str],
        period: str,
        period_start: datetime,
        period_end: datetime,
        points_delta: int
    ) -> None:
        """Insert or update leaderboard entry."""
        try:
            # Try to update existing entry
            result = await self.session.execute(
                text("""
                    UPDATE leaderboards
                    SET points = points + :points_delta,
                        questions_answered = questions_answered + 1,
                        last_updated = NOW()
                    WHERE user_id = :user_id
                        AND (category_id = :category_id OR (category_id IS NULL AND :category_id IS NULL))
                        AND period = :period
                        AND period_start = :period_start
                    RETURNING id
                """),
                {
                    "user_id": user_id,
                    "category_id": category_id,
                    "period": period,
                    "period_start": period_start,
                    "points_delta": points_delta
                }
            )
            
            if not result.scalar():
                # Insert new entry
                await self.session.execute(
                    text("""
                        INSERT INTO leaderboards
                        (id, user_id, category_id, period, points, questions_answered, 
                         period_start, period_end)
                        VALUES (gen_random_uuid()::text, :user_id, :category_id, :period, :points, 1,
                                :period_start, :period_end)
                    """),
                    {
                        "user_id": user_id,
                        "category_id": category_id,
                        "period": period,
                        "points": points_delta,
                        "period_start": period_start,
                        "period_end": period_end
                    }
                )
                
        except Exception as e:
            logger.error("Error upserting leaderboard entry", error=str(e))
    
    def _get_period_start(self, period: str) -> datetime:
        """Get start datetime for a period."""
        now = datetime.utcnow()
        
        if period == "daily":
            return now.replace(hour=0, minute=0, second=0, microsecond=0)
        elif period == "weekly":
            # Start of week (Monday)
            days_since_monday = now.weekday()
            return (now - timedelta(days=days_since_monday)).replace(
                hour=0, minute=0, second=0, microsecond=0
            )
        elif period == "monthly":
            return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        else:  # all_time
            return datetime(2024, 1, 1)  # System launch date
    
    def _get_period_bounds(self, period: str) -> tuple[datetime, datetime]:
        """Get start and end datetime for a period."""
        start = self._get_period_start(period)
        
        if period == "daily":
            end = start + timedelta(days=1)
        elif period == "weekly":
            end = start + timedelta(weeks=1)
        elif period == "monthly":
            # Get first day of next month
            if start.month == 12:
                end = start.replace(year=start.year + 1, month=1)
            else:
                end = start.replace(month=start.month + 1)
        else:  # all_time
            end = datetime(2099, 12, 31)
        
        return start, end