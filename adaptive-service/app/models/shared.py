"""
Shared Pydantic models used across the Adaptive Practice Service.
"""

from datetime import datetime
from enum import Enum
from typing import Dict, List, Optional, Union

from pydantic import BaseModel, Field, validator


class SessionType(str, Enum):
    """Practice session types."""
    FLASHCARD = "FLASHCARD"
    TIMED = "TIMED"
    ADAPTIVE = "ADAPTIVE"


class SessionStatus(str, Enum):
    """Practice session status."""
    ACTIVE = "ACTIVE"
    COMPLETED = "COMPLETED"
    ABANDONED = "ABANDONED"


class Difficulty(str, Enum):
    """Question difficulty levels."""
    EASY = "EASY"
    MEDIUM = "MEDIUM"
    HARD = "HARD"
    VERY_HARD = "VERY_HARD"


class QuestionType(str, Enum):
    """Science Bowl question types."""
    TOSSUP = "TOSSUP"
    BONUS = "BONUS"
    MULTIPLE_CHOICE = "MULTIPLE_CHOICE"
    SHORT_ANSWER = "SHORT_ANSWER"


class BaseResponse(BaseModel):
    """Base response model with common fields."""
    success: bool = True
    message: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class ErrorResponse(BaseResponse):
    """Error response model."""
    success: bool = False
    error_code: Optional[str] = None
    details: Optional[Dict] = None


class PaginationParams(BaseModel):
    """Pagination parameters for list endpoints."""
    page: int = Field(default=1, ge=1, description="Page number (1-based)")
    page_size: int = Field(default=20, ge=1, le=100, description="Items per page")
    
    @property
    def offset(self) -> int:
        """Calculate offset for database queries."""
        return (self.page - 1) * self.page_size


class PaginatedResponse(BaseResponse):
    """Paginated response wrapper."""
    total_count: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_previous: bool
    
    @classmethod
    def create(
        cls,
        items: List,
        total_count: int,
        pagination: PaginationParams
    ) -> "PaginatedResponse":
        """Create paginated response from items and pagination."""
        total_pages = (total_count + pagination.page_size - 1) // pagination.page_size
        
        return cls(
            data=items,
            total_count=total_count,
            page=pagination.page,
            page_size=pagination.page_size,
            total_pages=total_pages,
            has_next=pagination.page < total_pages,
            has_previous=pagination.page > 1
        )


class CategoryAbility(BaseModel):
    """User ability state for a specific category."""
    theta: float = Field(description="Ability estimate (-3 to +3 scale)")
    confidence: float = Field(description="Standard error of measurement")
    last_updated: datetime
    question_count: int = Field(description="Number of questions answered")
    
    @validator("theta")
    def validate_theta_range(cls, v):
        """Ensure theta is within reasonable IRT range."""
        if not -5.0 <= v <= 5.0:
            raise ValueError("Theta must be between -5.0 and 5.0")
        return v
    
    @validator("confidence")
    def validate_confidence_positive(cls, v):
        """Ensure confidence is positive."""
        if v <= 0:
            raise ValueError("Confidence must be positive")
        return v


class QuestionMetadata(BaseModel):
    """Question metadata for adaptive selection."""
    question_id: str
    category_id: str
    prompt: Optional[str] = None
    answer: Optional[str] = None
    category_name: Optional[str] = None
    difficulty: Difficulty
    question_type: QuestionType
    irt_difficulty: Optional[float] = None
    discrimination: Optional[float] = None
    guessing_parameter: Optional[float] = None
    
    
class UserContext(BaseModel):
    """User context for adaptive algorithms."""
    user_id: str
    category_abilities: Dict[str, CategoryAbility] = Field(default_factory=dict)
    global_ability: Optional[float] = None
    session_count: int = 0
    total_questions: int = 0
    recent_categories: List[str] = Field(default_factory=list)


class AlgorithmConfig(BaseModel):
    """Configuration for adaptive algorithms."""
    target_success_rate: float = Field(default=0.75, ge=0.0, le=1.0)
    difficulty_tolerance: float = Field(default=0.5, gt=0.0)
    variety_weight: float = Field(default=0.2, ge=0.0, le=1.0)
    max_repetition: int = Field(default=3, ge=1)
    min_questions_per_category: int = Field(default=1, ge=1)
    
    @validator("target_success_rate")
    def validate_success_rate(cls, v):
        """Ensure success rate is reasonable."""
        if not 0.5 <= v <= 0.9:
            raise ValueError("Target success rate should be between 0.5 and 0.9")
        return v


class SelectionContext(BaseModel):
    """Context for question selection algorithms."""
    
    user_ability: float = Field(..., description="User's current ability estimate")
    user_confidence: float = Field(..., description="Confidence in user ability")
    target_success_rate: float = Field(default=0.75, description="Target success rate")
    session_length: int = Field(default=20, description="Target session length")
    questions_answered: int = Field(default=0, description="Questions answered so far")
    recent_questions: List[str] = Field(default=[], description="Recently answered question IDs")
    category_focus: Optional[str] = Field(None, description="Category to focus on")
    difficulty_preference: Optional[str] = Field(None, description="Difficulty preference")
    time_remaining: Optional[int] = Field(None, description="Time remaining in session (minutes)")
    
    @validator("target_success_rate")
    def validate_target_rate(cls, v):
        """Ensure target success rate is reasonable."""
        if not 0.5 <= v <= 0.9:
            raise ValueError("Target success rate should be between 0.5 and 0.9")
        return v