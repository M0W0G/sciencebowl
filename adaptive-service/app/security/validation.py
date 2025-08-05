"""
Input validation and sanitization for the Adaptive Practice Service.

Provides comprehensive input validation, sanitization, and security controls
to prevent injection attacks and ensure data integrity.
"""

import re
import html
import uuid
from typing import Any, Dict, List, Optional, Union
from datetime import datetime, timedelta

import structlog
from fastapi import HTTPException
from starlette.status import HTTP_400_BAD_REQUEST
from pydantic import BaseModel, validator, Field

logger = structlog.get_logger(__name__)


class ValidationError(HTTPException):
    """Custom validation error."""
    
    def __init__(self, detail: str, field: Optional[str] = None):
        error_detail = f"Validation error"
        if field:
            error_detail += f" in field '{field}'"
        error_detail += f": {detail}"
        
        super().__init__(
            status_code=HTTP_400_BAD_REQUEST,
            detail=error_detail
        )


class InputSanitizer:
    """Input sanitization utilities."""
    
    @staticmethod
    def sanitize_string(value: str, max_length: int = 1000) -> str:
        """Sanitize string input."""
        if not isinstance(value, str):
            raise ValidationError("Input must be a string")
        
        # Limit length
        if len(value) > max_length:
            raise ValidationError(f"Input too long (max {max_length} characters)")
        
        # HTML escape
        sanitized = html.escape(value.strip())
        
        # Remove potentially dangerous characters
        sanitized = re.sub(r'[<>"\'\x00-\x1f\x7f-\x9f]', '', sanitized)
        
        return sanitized
    
    @staticmethod
    def sanitize_user_id(user_id: str) -> str:
        """Sanitize user ID input."""
        if not isinstance(user_id, str):
            raise ValidationError("User ID must be a string")
        
        # Remove whitespace
        user_id = user_id.strip()
        
        # Check format (Auth0 format: auth0|xxx or google-oauth2|xxx, etc.)
        if not re.match(r'^[a-zA-Z0-9][a-zA-Z0-9\|\-_\.@]{1,63}$', user_id):
            raise ValidationError("Invalid user ID format")
        
        return user_id
    
    @staticmethod
    def sanitize_session_id(session_id: str) -> str:
        """Sanitize session ID input."""
        if not isinstance(session_id, str):
            raise ValidationError("Session ID must be a string")
        
        session_id = session_id.strip()
        
        # Validate as UUID or similar format
        try:
            # Try as UUID first
            uuid.UUID(session_id)
            return session_id
        except ValueError:
            # Check for custom ID format (alphanumeric + hyphens)
            if not re.match(r'^[a-zA-Z0-9\-_]{8,64}$', session_id):
                raise ValidationError("Invalid session ID format")
            return session_id
    
    @staticmethod
    def sanitize_question_id(question_id: str) -> str:
        """Sanitize question ID input."""
        if not isinstance(question_id, str):
            raise ValidationError("Question ID must be a string")
        
        question_id = question_id.strip()
        
        # Validate as UUID or similar format
        try:
            uuid.UUID(question_id)
            return question_id
        except ValueError:
            if not re.match(r'^[a-zA-Z0-9\-_]{8,64}$', question_id):
                raise ValidationError("Invalid question ID format")
            return question_id
    
    @staticmethod
    def sanitize_category_ids(category_ids: List[str]) -> List[str]:
        """Sanitize list of category IDs."""
        if not isinstance(category_ids, list):
            raise ValidationError("Category IDs must be a list")
        
        if len(category_ids) > 50:
            raise ValidationError("Too many categories (max 50)")
        
        sanitized = []
        for cat_id in category_ids:
            if not isinstance(cat_id, str):
                raise ValidationError("Each category ID must be a string")
            
            cat_id = cat_id.strip()
            if not re.match(r'^[a-zA-Z0-9\-_\.]{1,64}$', cat_id):
                raise ValidationError(f"Invalid category ID format: {cat_id}")
            
            sanitized.append(cat_id)
        
        return sanitized
    
    @staticmethod
    def validate_numeric_range(
        value: Union[int, float], 
        min_val: Optional[Union[int, float]] = None,
        max_val: Optional[Union[int, float]] = None,
        field_name: str = "value"
    ) -> Union[int, float]:
        """Validate numeric value is within range."""
        if not isinstance(value, (int, float)):
            raise ValidationError(f"{field_name} must be a number")
        
        if min_val is not None and value < min_val:
            raise ValidationError(f"{field_name} must be >= {min_val}")
        
        if max_val is not None and value > max_val:
            raise ValidationError(f"{field_name} must be <= {max_val}")
        
        return value


class SecurityValidator:
    """Security-focused validation utilities."""
    
    @staticmethod
    def validate_request_size(data: Dict[str, Any], max_size_mb: float = 1.0) -> None:
        """Validate request data size."""
        import sys
        
        size_bytes = sys.getsizeof(str(data))
        max_bytes = max_size_mb * 1024 * 1024
        
        if size_bytes > max_bytes:
            raise ValidationError(f"Request too large (max {max_size_mb}MB)")
    
    @staticmethod
    def validate_rate_limit_key(key: str) -> str:
        """Validate and sanitize rate limit key."""
        if not isinstance(key, str):
            raise ValidationError("Rate limit key must be string")
        
        # Remove special characters that could be used for cache injection
        key = re.sub(r'[^a-zA-Z0-9\-_\.]', '', key)
        
        if len(key) > 128:
            key = key[:128]
        
        return key
    
    @staticmethod
    def detect_sql_injection(value: str) -> bool:
        """Basic SQL injection detection."""
        if not isinstance(value, str):
            return False
        
        # Common SQL injection patterns
        sql_patterns = [
            r"('|(\\'))+.*(;|--|\||,)",
            r"\\w*((\%27)|(\'))((\%6F)|o|(\%4F))((\%72)|r|(\%52))",
            r"((\%27)|(\'))union",
            r"exec(\s|\+)+(s|x)p\w+",
            r"UNION.*SELECT",
            r"INSERT.*INTO",
            r"DELETE.*FROM",
            r"DROP.*TABLE",
            r"CREATE.*TABLE",
            r"ALTER.*TABLE",
            r";.*--",
            r"'.*OR.*'.*'.*=.*'",
            r'".*OR.*".*".*=.*"'
        ]
        
        value_upper = value.upper()
        for pattern in sql_patterns:
            if re.search(pattern, value_upper, re.IGNORECASE):
                logger.warning("Potential SQL injection detected", pattern=pattern, value=value[:100])
                return True
        
        return False
    
    @staticmethod
    def detect_xss_attempt(value: str) -> bool:
        """Basic XSS detection."""
        if not isinstance(value, str):
            return False
        
        # Common XSS patterns
        xss_patterns = [
            r"<script[^>]*>.*?</script>",
            r"javascript:",
            r"on\w+\s*=",
            r"<iframe[^>]*>",
            r"<object[^>]*>",
            r"<embed[^>]*>",
            r"<link[^>]*>",
            r"<meta[^>]*>",
            r"eval\s*\(",
            r"expression\s*\("
        ]
        
        for pattern in xss_patterns:
            if re.search(pattern, value, re.IGNORECASE):
                logger.warning("Potential XSS attempt detected", pattern=pattern, value=value[:100])
                return True
        
        return False
    
    @staticmethod
    def validate_session_duration(minutes: int) -> int:
        """Validate session duration is reasonable."""
        if not isinstance(minutes, int):
            raise ValidationError("Session duration must be an integer")
        
        if minutes < 5:
            raise ValidationError("Session duration must be at least 5 minutes")
        
        if minutes > 240:  # 4 hours max
            raise ValidationError("Session duration cannot exceed 240 minutes")
        
        return minutes
    
    @staticmethod
    def validate_response_time(response_time_ms: int) -> int:
        """Validate response time is reasonable."""
        if not isinstance(response_time_ms, int):
            raise ValidationError("Response time must be an integer")
        
        if response_time_ms < 0:
            raise ValidationError("Response time cannot be negative")
        
        if response_time_ms > 600000:  # 10 minutes max
            raise ValidationError("Response time too long (max 10 minutes)")
        
        return response_time_ms


# Pydantic models with enhanced validation

class SecureAdaptiveSessionRequest(BaseModel):
    """Secure version of AdaptiveSessionRequest with validation."""
    
    user_id: str = Field(..., min_length=1, max_length=64)
    target_categories: Optional[List[str]] = Field(default=None, max_items=20)
    session_length_minutes: Optional[int] = Field(default=30, ge=5, le=240)
    learning_objectives: Optional[Dict[str, Any]] = Field(default=None)
    algorithm_config: Optional[Dict[str, Any]] = Field(default=None)
    
    @validator('user_id')
    def validate_user_id(cls, v):
        return InputSanitizer.sanitize_user_id(v)
    
    @validator('target_categories')
    def validate_categories(cls, v):
        if v is not None:
            return InputSanitizer.sanitize_category_ids(v)
        return v
    
    @validator('session_length_minutes')
    def validate_duration(cls, v):
        if v is not None:
            return SecurityValidator.validate_session_duration(v)
        return v
    
    class Config:
        max_anystr_length = 1000
        validate_assignment = True


class SecureSubmitResponseRequest(BaseModel):
    """Secure version of SubmitResponseRequest with validation."""
    
    session_id: str = Field(..., min_length=8, max_length=64)
    question_id: str = Field(..., min_length=8, max_length=64)
    user_id: str = Field(..., min_length=1, max_length=64)
    is_correct: bool
    response_time_ms: int = Field(..., ge=0, le=600000)
    submitted_answer: Optional[str] = Field(default=None, max_length=2000)
    
    @validator('session_id')
    def validate_session_id(cls, v):
        return InputSanitizer.sanitize_session_id(v)
    
    @validator('question_id')
    def validate_question_id(cls, v):
        return InputSanitizer.sanitize_question_id(v)
    
    @validator('user_id')
    def validate_user_id(cls, v):
        return InputSanitizer.sanitize_user_id(v)
    
    @validator('response_time_ms')
    def validate_response_time(cls, v):
        return SecurityValidator.validate_response_time(v)
    
    @validator('submitted_answer')
    def validate_answer(cls, v):
        if v is not None:
            # Check for injection attempts
            if SecurityValidator.detect_sql_injection(v):
                raise ValidationError("Invalid answer format")
            if SecurityValidator.detect_xss_attempt(v):
                raise ValidationError("Invalid answer format")
            return InputSanitizer.sanitize_string(v, max_length=2000)
        return v
    
    class Config:
        max_anystr_length = 2000
        validate_assignment = True


class SecureNextQuestionRequest(BaseModel):
    """Secure version of NextQuestionRequest with validation."""
    
    session_id: str = Field(..., min_length=8, max_length=64)
    user_id: str = Field(..., min_length=1, max_length=64)
    preferences: Optional[Dict[str, Any]] = Field(default=None)
    
    @validator('session_id')
    def validate_session_id(cls, v):
        return InputSanitizer.sanitize_session_id(v)
    
    @validator('user_id')
    def validate_user_id(cls, v):
        return InputSanitizer.sanitize_user_id(v)
    
    class Config:
        max_anystr_length = 1000
        validate_assignment = True


def validate_request_data(data: Dict[str, Any]) -> None:
    """Comprehensive request validation."""
    # Size validation
    SecurityValidator.validate_request_size(data)
    
    # Check for potential attacks in string values
    def check_string_value(value: Any, path: str = ""):
        if isinstance(value, str):
            if SecurityValidator.detect_sql_injection(value):
                raise ValidationError(f"Invalid input format at {path}")
            if SecurityValidator.detect_xss_attempt(value):
                raise ValidationError(f"Invalid input format at {path}")
        elif isinstance(value, dict):
            for k, v in value.items():
                check_string_value(v, f"{path}.{k}")
        elif isinstance(value, list):
            for i, v in enumerate(value):
                check_string_value(v, f"{path}[{i}]")
    
    check_string_value(data, "request")


def security_headers() -> Dict[str, str]:
    """Generate security headers for responses."""
    return {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "X-XSS-Protection": "1; mode=block",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Content-Security-Policy": "default-src 'self'",
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains"
    }