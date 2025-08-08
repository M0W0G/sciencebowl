"""
Configuration management for the Adaptive Practice Service.

Uses Pydantic Settings for environment variable management and validation.
"""

import os
from functools import lru_cache
from typing import List, Optional, Any, Union

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def parse_comma_list(value: Union[str, List[str]]) -> List[str]:
    """Parse comma-separated string or return list as-is."""
    if isinstance(value, str):
        return [item.strip() for item in value.split(",") if item.strip()]
    return value if value else []


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=False
    )
    
    # Application settings
    app_name: str = "Adaptive Practice Service"
    debug: bool = Field(default=False, alias="DEBUG")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    host: str = Field(default="0.0.0.0", alias="HOST")
    port: int = Field(default=8001, alias="PORT")
    
    # Security settings - accept string or list, parse in validator
    allowed_hosts: Union[str, List[str]] = Field(
        default="localhost,127.0.0.1,0.0.0.0",
        alias="ALLOWED_HOSTS"
    )
    cors_origins: Union[str, List[str]] = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        alias="CORS_ORIGINS" 
    )
    
    # Database settings (shared PostgreSQL)
    database_url: str = Field(default="postgresql+asyncpg://postgres:postgres@localhost:5432/sciencebowl", alias="DATABASE_URL")
    database_pool_size: int = Field(default=10, alias="DATABASE_POOL_SIZE")
    database_pool_overflow: int = Field(default=20, alias="DATABASE_POOL_OVERFLOW")
    
    # Redis cache settings
    redis_url: str = Field(default="redis://localhost:6379/1", alias="REDIS_URL")
    redis_password: Optional[str] = Field(default=None, alias="REDIS_PASSWORD")
    cache_ttl: int = Field(default=300, alias="CACHE_TTL")  # 5 minutes
    
    # Authentication settings (Auth0 JWT validation)
    auth0_domain: Optional[str] = Field(default=None, alias="AUTH0_DOMAIN")
    auth0_audience: Optional[str] = Field(default=None, alias="AUTH0_AUDIENCE") 
    auth0_algorithms: Union[str, List[str]] = Field(default="RS256", alias="AUTH0_ALGORITHMS")
    
    # Security settings
    require_auth: bool = Field(default=True, alias="REQUIRE_AUTH")
    internal_api_token: Optional[str] = Field(default=None, alias="INTERNAL_API_TOKEN")
    encryption_key: Optional[str] = Field(default=None, alias="ENCRYPTION_KEY")
    max_request_size_mb: float = Field(default=1.0, alias="MAX_REQUEST_SIZE_MB")
    
    # IRT Algorithm settings
    irt_default_ability: float = Field(default=0.0, alias="IRT_DEFAULT_ABILITY")
    irt_default_confidence: float = Field(default=2.0, alias="IRT_DEFAULT_CONFIDENCE")
    irt_min_questions: int = Field(default=5, alias="IRT_MIN_QUESTIONS")
    irt_max_questions: int = Field(default=100, alias="IRT_MAX_QUESTIONS")
    
    # Question selection settings
    target_success_rate: float = Field(default=0.75, alias="TARGET_SUCCESS_RATE")  # 75%
    difficulty_tolerance: float = Field(default=0.5, alias="DIFFICULTY_TOLERANCE")
    variety_weight: float = Field(default=0.2, alias="VARIETY_WEIGHT")
    
    # Points and gamification settings
    points_correct_answer: int = Field(default=10, alias="POINTS_CORRECT_ANSWER")
    points_streak_multiplier: float = Field(default=1.5, alias="POINTS_STREAK_MULTIPLIER")
    points_difficulty_bonus: float = Field(default=0.5, alias="POINTS_DIFFICULTY_BONUS")
    
    # Performance settings
    max_concurrent_sessions: int = Field(default=100, alias="MAX_CONCURRENT_SESSIONS")
    session_timeout_minutes: int = Field(default=60, alias="SESSION_TIMEOUT_MINUTES")
    
    @field_validator("allowed_hosts", "cors_origins", "auth0_algorithms", mode="after")
    @classmethod
    def parse_list_fields(cls, v: Union[str, List[str]]) -> List[str]:
        """Parse comma-separated strings into lists."""
        return parse_comma_list(v)
    
    @field_validator("target_success_rate")
    @classmethod
    def validate_success_rate(cls, v):
        """Ensure target success rate is between 0 and 1."""
        if not 0.0 <= v <= 1.0:
            raise ValueError("Target success rate must be between 0.0 and 1.0")
        return v
    
    @field_validator("difficulty_tolerance")
    @classmethod
    def validate_difficulty_tolerance(cls, v):
        """Ensure difficulty tolerance is positive."""
        if v <= 0:
            raise ValueError("Difficulty tolerance must be positive")
        return v


@lru_cache()
def get_settings() -> Settings:
    """Get cached application settings."""
    return Settings()