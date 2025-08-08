"""
Configuration management for the Adaptive Practice Service.

Uses Pydantic Settings for environment variable management and validation.
"""

import os
from functools import lru_cache
from typing import List, Optional, Any

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=False,
        # Explicitly tell Pydantic which fields to ignore from env
        fields={
            'allowed_hosts': {'exclude': True},
            'cors_origins': {'exclude': True},
            'auth0_algorithms': {'exclude': True}
        }
    )
    
    # Application settings
    app_name: str = "Adaptive Practice Service"
    debug: bool = Field(default=False, alias="DEBUG")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    host: str = Field(default="0.0.0.0", alias="HOST")
    port: int = Field(default=8001, alias="PORT")
    
    # Security settings - string fields that will be parsed
    allowed_hosts_str: str = Field(
        default="localhost,127.0.0.1,0.0.0.0",
        alias="ALLOWED_HOSTS"
    )
    cors_origins_str: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        alias="CORS_ORIGINS" 
    )
    
    # Computed list fields - not loaded from environment
    allowed_hosts: List[str] = Field(default_factory=list)
    cors_origins: List[str] = Field(default_factory=list)
    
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
    auth0_algorithms_str: str = Field(default="RS256", alias="AUTH0_ALGORITHMS")
    auth0_algorithms: List[str] = Field(default_factory=list)
    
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
    
    @model_validator(mode="after")
    def parse_list_fields(self) -> "Settings":
        """Parse comma-separated strings into lists after model creation."""
        # Parse allowed_hosts
        if self.allowed_hosts_str:
            self.allowed_hosts = [item.strip() for item in self.allowed_hosts_str.split(",")]
        
        # Parse cors_origins  
        if self.cors_origins_str:
            self.cors_origins = [item.strip() for item in self.cors_origins_str.split(",")]
        
        # Parse auth0_algorithms
        if self.auth0_algorithms_str:
            self.auth0_algorithms = [item.strip() for item in self.auth0_algorithms_str.split(",")]
        
        return self
    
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