"""
Pydantic models for adaptive practice endpoints.

These models provide type safety, validation, and API documentation
for all adaptive learning operations.
"""

from datetime import datetime
from typing import Dict, List, Optional
from enum import Enum

from pydantic import BaseModel, Field, validator

from .shared import (
    BaseResponse, 
    CategoryAbility, 
    QuestionMetadata, 
    AlgorithmConfig,
    SessionType,
    SessionStatus,
    Difficulty,
    QuestionType
)


class AdaptiveSessionRequest(BaseModel):
    """Request to start a new adaptive practice session."""
    user_id: str = Field(description="User identifier")
    target_categories: Optional[List[str]] = Field(
        default=None, 
        description="Specific categories to focus on (empty = all categories)"
    )
    learning_objectives: Optional[Dict] = Field(
        default_factory=dict,
        description="Learning goals configuration"
    )
    algorithm_config: Optional[AlgorithmConfig] = Field(
        default=None,
        description="Custom algorithm parameters"
    )
    session_length_minutes: Optional[int] = Field(
        default=30,
        ge=5,
        le=180,
        description="Target session length in minutes"
    )


class AdaptiveSessionResponse(BaseResponse):
    """Response containing new adaptive session details."""
    session_id: str
    user_id: str
    target_categories: List[str]
    algorithm_config: AlgorithmConfig
    estimated_questions: int = Field(description="Estimated questions in session")
    first_question: Optional[QuestionMetadata] = None
    questions_served: int = Field(default=0, description="Questions served in this session")


class NextQuestionRequest(BaseModel):
    """Request for the next adaptive question."""
    session_id: str
    user_id: str


class NextQuestionResponse(BaseResponse):
    """Response containing the next adaptive question."""
    question: QuestionMetadata
    metadata: Dict = Field(description="Additional question context")
    session_progress: Dict = Field(description="Current session progress")
    
    class Config:
        schema_extra = {
            "example": {
                "success": True,
                "question": {
                    "question_id": "q_123",
                    "category_id": "physics_mechanics",
                    "difficulty": "MEDIUM",
                    "question_type": "TOSSUP",
                    "irt_difficulty": 0.2,
                    "discrimination": 1.3,
                    "guessing_parameter": 0.0
                },
                "metadata": {
                    "selection_reason": "optimal_difficulty",
                    "target_difficulty": 0.1,
                    "user_ability": 0.3,
                    "expected_success_rate": 0.75,
                    "question_number": 5
                },
                "session_progress": {
                    "questions_answered": 4,
                    "questions_correct": 3,
                    "time_elapsed_minutes": 8,
                    "estimated_remaining_questions": 6
                }
            }
        }


class SubmitResponseRequest(BaseModel):
    """Request to submit a response to an adaptive question."""
    session_id: str
    user_id: str
    question_id: str
    response: str = Field(description="User's submitted answer")
    is_correct: bool
    response_time_ms: int = Field(ge=0, description="Response time in milliseconds")
    confidence_level: Optional[int] = Field(
        default=None,
        ge=1,
        le=5,
        description="User's confidence in their answer (1-5 scale)"
    )


class AbilityUpdate(BaseModel):
    """Updated ability estimates after response."""
    category_id: str
    old_ability: float
    new_ability: float
    old_confidence: float
    new_confidence: float
    improvement: float = Field(description="Change in ability estimate")


class SubmitResponseResponse(BaseResponse):
    """Response after submitting an adaptive question response."""
    session_id: str
    question_id: str
    is_correct: bool
    points_earned: int
    ability_updates: List[AbilityUpdate]
    performance_summary: Dict = Field(description="Current session performance")
    next_question_preview: Optional[Dict] = Field(
        default=None,
        description="Preview of next question difficulty/category"
    )


class GetAbilityRequest(BaseModel):
    """Request to get user's current ability estimates."""
    user_id: str
    category_ids: Optional[List[str]] = Field(
        default=None,
        description="Specific categories (empty = all categories)"
    )


class UserAbilityState(BaseModel):
    """Complete user ability state."""
    user_id: str
    global_ability: Optional[float] = Field(description="Overall ability estimate")
    category_abilities: Dict[str, CategoryAbility]
    last_updated: datetime
    total_questions: int = Field(description="Total questions answered across all categories")
    confidence_level: str = Field(description="Overall confidence in estimates")
    
    @validator("confidence_level")
    def validate_confidence_level(cls, v):
        """Validate confidence level is one of expected values."""
        valid_levels = ["very_low", "low", "medium", "high", "very_high"]
        if v not in valid_levels:
            raise ValueError(f"Confidence level must be one of: {valid_levels}")
        return v


class GetAbilityResponse(BaseResponse):
    """Response containing user ability estimates."""
    ability_state: UserAbilityState
    recommendations: List[str] = Field(description="Personalized learning recommendations")
    progress_insights: Dict = Field(description="Learning progress analysis")


class CalibrationRequest(BaseModel):
    """Request to calibrate question difficulties."""
    question_ids: Optional[List[str]] = Field(
        default=None,
        description="Specific questions to calibrate (empty = all)"
    )
    min_responses: int = Field(
        default=30,
        ge=10,
        description="Minimum responses required for calibration"
    )
    recalibrate_all: bool = Field(
        default=False,
        description="Force recalibration of all questions"
    )


class QuestionCalibrationResult(BaseModel):
    """Calibration result for a single question."""
    question_id: str
    old_difficulty: Optional[float]
    new_difficulty: float
    discrimination: float
    guessing_parameter: float
    response_count: int
    calibration_quality: str = Field(description="Quality assessment of calibration")
    
    @validator("calibration_quality")
    def validate_calibration_quality(cls, v):
        """Validate calibration quality assessment."""
        valid_qualities = ["excellent", "good", "fair", "poor", "insufficient_data"]
        if v not in valid_qualities:
            raise ValueError(f"Calibration quality must be one of: {valid_qualities}")
        return v


class CalibrationResponse(BaseResponse):
    """Response containing question calibration results."""
    calibrated_questions: List[QuestionCalibrationResult]
    summary: Dict = Field(description="Calibration summary statistics")
    recommendations: List[str] = Field(description="Recommendations for improving calibration")


class SessionAnalyticsRequest(BaseModel):
    """Request for adaptive session analytics."""
    user_id: Optional[str] = None
    session_ids: Optional[List[str]] = None
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    category_id: Optional[str] = None


class SessionAnalytics(BaseModel):
    """Analytics data for an adaptive session."""
    session_id: str
    user_id: str
    start_time: datetime
    end_time: Optional[datetime]
    questions_answered: int
    accuracy: float
    average_difficulty: float
    ability_change: Dict[str, float] = Field(description="Ability change by category")
    efficiency_score: float = Field(description="Learning efficiency (0-1 scale)")
    engagement_score: float = Field(description="Engagement level (0-1 scale)")


class SessionAnalyticsResponse(BaseResponse):
    """Response containing session analytics."""
    sessions: List[SessionAnalytics]
    aggregate_stats: Dict = Field(description="Aggregated statistics across sessions")
    insights: List[str] = Field(description="Generated insights and recommendations")


class AlgorithmPerformanceMetrics(BaseModel):
    """Performance metrics for the adaptive algorithm."""
    total_sessions: int
    average_session_length: float
    average_accuracy: float
    ability_improvement_rate: float
    user_satisfaction_score: float
    algorithm_efficiency: float = Field(description="Questions needed to reach target accuracy")
    
    
class AlgorithmPerformanceResponse(BaseResponse):
    """Response containing algorithm performance metrics."""
    metrics: AlgorithmPerformanceMetrics
    trends: Dict = Field(description="Performance trends over time")
    recommendations: List[str] = Field(description="Algorithm tuning recommendations")