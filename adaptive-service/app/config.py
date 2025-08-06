"""
Configuration management for the Adaptive Practice Service.

Uses Pydantic Settings for environment variable management and validation.
"""

import os
from functools import lru_cache
from typing import List, Optional

from pydantic import Field, validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # Application settings
    app_name: str = "Adaptive Practice Service"
    debug: bool = Field(default=False, env="DEBUG")
    log_level: str = Field(default="INFO", env="LOG_LEVEL")
    host: str = Field(default="0.0.0.0", env="HOST")
    port: int = Field(default=8001, env="PORT")
    
    # Security settings
    allowed_hosts: List[str] = Field(
        default=["localhost", "127.0.0.1", "0.0.0.0"],
        env="ALLOWED_HOSTS"
    )
    cors_origins: List[str] = Field(
        default=["http://localhost:3000", "http://127.0.0.1:3000"],
        env="CORS_ORIGINS" 
    )
    
    # Database settings (shared PostgreSQL)
    database_url: str = Field(default="postgresql+asyncpg://postgres:postgres@localhost:5432/sciencebowl", env="DATABASE_URL")
    database_pool_size: int = Field(default=10, env="DATABASE_POOL_SIZE")
    database_pool_overflow: int = Field(default=20, env="DATABASE_POOL_OVERFLOW")
    
    # Redis cache settings
    redis_url: str = Field(default="redis://localhost:6379/1", env="REDIS_URL")
    redis_password: Optional[str] = Field(default=None, env="REDIS_PASSWORD")
    cache_ttl: int = Field(default=300, env="CACHE_TTL")  # 5 minutes
    
    # Authentication settings (Auth0 JWT validation)
    auth0_domain: Optional[str] = Field(default=None, env="AUTH0_DOMAIN")
    auth0_audience: Optional[str] = Field(default=None, env="AUTH0_AUDIENCE") 
    auth0_algorithms: List[str] = Field(default=["RS256"], env="AUTH0_ALGORITHMS")
    
    # Security settings
    require_auth: bool = Field(default=True, env="REQUIRE_AUTH")
    internal_api_token: Optional[str] = Field(default=None, env="INTERNAL_API_TOKEN")
    encryption_key: Optional[str] = Field(default=None, env="ENCRYPTION_KEY")
    max_request_size_mb: float = Field(default=1.0, env="MAX_REQUEST_SIZE_MB")
    
    # IRT Algorithm settings
    irt_default_ability: float = Field(default=0.0, env="IRT_DEFAULT_ABILITY")
    irt_default_confidence: float = Field(default=2.0, env="IRT_DEFAULT_CONFIDENCE")
    irt_min_questions: int = Field(default=5, env="IRT_MIN_QUESTIONS")
    irt_max_questions: int = Field(default=100, env="IRT_MAX_QUESTIONS")
    
    # Question selection settings
    target_success_rate: float = Field(default=0.75, env="TARGET_SUCCESS_RATE")  # 75%
    difficulty_tolerance: float = Field(default=0.5, env="DIFFICULTY_TOLERANCE")
    variety_weight: float = Field(default=0.2, env="VARIETY_WEIGHT")
    
    # Points and gamification settings
    points_correct_answer: int = Field(default=10, env="POINTS_CORRECT_ANSWER")
    points_streak_multiplier: float = Field(default=1.5, env="POINTS_STREAK_MULTIPLIER")
    points_difficulty_bonus: float = Field(default=0.5, env="POINTS_DIFFICULTY_BONUS")
    
    # Performance settings
    max_concurrent_sessions: int = Field(default=100, env="MAX_CONCURRENT_SESSIONS")
    session_timeout_minutes: int = Field(default=60, env="SESSION_TIMEOUT_MINUTES")
    
    @validator("cors_origins", "allowed_hosts", "auth0_algorithms", pre=True)
    def parse_list_from_string(cls, v):
        """Parse comma-separated string into list."""
        if isinstance(v, str):
            return [item.strip() for item in v.split(",")]
        return v
    
    @validator("target_success_rate")
    def validate_success_rate(cls, v):
        """Ensure target success rate is between 0 and 1."""
        if not 0.0 <= v <= 1.0:
            raise ValueError("Target success rate must be between 0.0 and 1.0")
        return v
    
    @validator("difficulty_tolerance")
    def validate_difficulty_tolerance(cls, v):
        """Ensure difficulty tolerance is positive."""
        if v <= 0:
            raise ValueError("Difficulty tolerance must be positive")
        return v
    
    class Config:
        env_file = ".env"
        case_sensitive = False


@lru_cache()
def get_settings() -> Settings:
    """Get cached application settings."""
    return Settings()