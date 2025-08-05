"""
Security module for the Adaptive Practice Service.

This module provides authentication, authorization, input validation,
and other security controls for production deployment.
"""

from .auth import (
    JWTBearer,
    get_current_user,
    require_permission,
    AuthenticationError,
    AuthorizationError
)
from .validation import (
    SecurityValidator,
    InputSanitizer,
    ValidationError
)
from .rate_limiting import (
    RateLimiter,
    rate_limit,
    TooManyRequestsError
)

__all__ = [
    'JWTBearer',
    'get_current_user', 
    'require_permission',
    'AuthenticationError',
    'AuthorizationError',
    'SecurityValidator',
    'InputSanitizer',
    'ValidationError',
    'RateLimiter',
    'rate_limit',
    'TooManyRequestsError'
]