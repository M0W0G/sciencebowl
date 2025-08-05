"""
Secure error handling for the Adaptive Practice Service.

Prevents information disclosure while providing useful feedback
and comprehensive logging for debugging.
"""

import traceback
import uuid
from typing import Any, Dict, Optional
from datetime import datetime

import structlog
from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse
from starlette.status import (
    HTTP_400_BAD_REQUEST,
    HTTP_401_UNAUTHORIZED,
    HTTP_403_FORBIDDEN,
    HTTP_404_NOT_FOUND,
    HTTP_429_TOO_MANY_REQUESTS,
    HTTP_500_INTERNAL_SERVER_ERROR
)

from app.config import get_settings

logger = structlog.get_logger(__name__)
settings = get_settings()


class SecureError:
    """Secure error response that prevents information disclosure."""
    
    def __init__(
        self,
        error_id: str,
        message: str,
        status_code: int,
        error_type: str = "general",
        details: Optional[Dict[str, Any]] = None
    ):
        self.error_id = error_id
        self.message = message
        self.status_code = status_code
        self.error_type = error_type
        self.details = details or {}
        self.timestamp = datetime.utcnow().isoformat()
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON response."""
        response = {
            "error": {
                "id": self.error_id,
                "type": self.error_type,
                "message": self.message,
                "timestamp": self.timestamp
            }
        }
        
        # Only include details in debug mode
        if settings.debug and self.details:
            response["error"]["details"] = self.details
        
        return response


class ErrorLogger:
    """Secure error logging with sensitive data filtering."""
    
    @staticmethod
    def log_error(
        error: Exception,
        request: Optional[Request] = None,
        error_id: Optional[str] = None,
        additional_context: Optional[Dict[str, Any]] = None
    ) -> str:
        """Log error with secure context information."""
        if not error_id:
            error_id = str(uuid.uuid4())
        
        # Build secure context
        context = {
            "error_id": error_id,
            "error_type": type(error).__name__,
            "error_message": str(error)
        }
        
        # Add request context (sanitized)
        if request:
            context.update({
                "method": request.method,
                "path": request.url.path,
                "user_agent": request.headers.get("User-Agent", "")[:200],  # Limit length
            })
            
            # Add user info if available (from auth middleware)
            if hasattr(request.state, 'user'):
                user = request.state.user
                context["user_id"] = getattr(user, 'sub', 'unknown')
            
            # Add client IP (sanitized)
            client_ip = getattr(request.client, 'host', 'unknown') if request.client else 'unknown'
            context["client_ip"] = client_ip
        
        # Add additional context
        if additional_context:
            # Filter out sensitive data
            filtered_context = ErrorLogger._filter_sensitive_data(additional_context)
            context.update(filtered_context)
        
        # Log with appropriate level
        if isinstance(error, (HTTPException,)):
            if error.status_code >= 500:
                logger.error("HTTP server error", **context, exc_info=True)
            elif error.status_code >= 400:
                logger.warning("HTTP client error", **context)
            else:
                logger.info("HTTP response", **context)
        else:
            logger.error("Unhandled exception", **context, exc_info=True)
        
        return error_id
    
    @staticmethod
    def _filter_sensitive_data(data: Dict[str, Any]) -> Dict[str, Any]:
        """Filter out sensitive data from context."""
        sensitive_keys = {
            'password', 'token', 'secret', 'key', 'auth', 'credential',
            'session_id', 'user_id', 'email', 'ssn', 'credit_card'
        }
        
        filtered = {}
        for key, value in data.items():
            key_lower = key.lower()
            
            # Check if key contains sensitive terms
            if any(sensitive_term in key_lower for sensitive_term in sensitive_keys):
                filtered[key] = "[REDACTED]"
            elif isinstance(value, str) and len(value) > 1000:
                # Truncate very long strings
                filtered[key] = value[:1000] + "...[TRUNCATED]"
            elif isinstance(value, dict):
                # Recursively filter nested dictionaries
                filtered[key] = ErrorLogger._filter_sensitive_data(value)
            else:
                filtered[key] = value
        
        return filtered


class ProductionErrorHandler:
    """Production-ready error handler that prevents information disclosure."""
    
    @staticmethod
    def handle_validation_error(error: Exception, request: Request) -> JSONResponse:
        """Handle validation errors."""
        error_id = ErrorLogger.log_error(error, request)
        
        # Provide helpful but secure message
        if "Invalid" in str(error) or "required" in str(error).lower():
            message = "Invalid input data. Please check your request and try again."
        else:
            message = "Request validation failed. Please verify your input."
        
        secure_error = SecureError(
            error_id=error_id,
            message=message,
            status_code=HTTP_400_BAD_REQUEST,
            error_type="validation_error"
        )
        
        return JSONResponse(
            status_code=HTTP_400_BAD_REQUEST,
            content=secure_error.to_dict()
        )
    
    @staticmethod
    def handle_authentication_error(error: Exception, request: Request) -> JSONResponse:
        """Handle authentication errors."""
        error_id = ErrorLogger.log_error(error, request)
        
        secure_error = SecureError(
            error_id=error_id,
            message="Authentication required. Please provide valid credentials.",
            status_code=HTTP_401_UNAUTHORIZED,
            error_type="authentication_error"
        )
        
        headers = {"WWW-Authenticate": "Bearer"}
        
        return JSONResponse(
            status_code=HTTP_401_UNAUTHORIZED,
            content=secure_error.to_dict(),
            headers=headers
        )
    
    @staticmethod
    def handle_authorization_error(error: Exception, request: Request) -> JSONResponse:
        """Handle authorization errors."""
        error_id = ErrorLogger.log_error(error, request)
        
        secure_error = SecureError(
            error_id=error_id,
            message="Access denied. You don't have permission to access this resource.",
            status_code=HTTP_403_FORBIDDEN,
            error_type="authorization_error"
        )
        
        return JSONResponse(
            status_code=HTTP_403_FORBIDDEN,
            content=secure_error.to_dict()
        )
    
    @staticmethod
    def handle_not_found_error(error: Exception, request: Request) -> JSONResponse:
        """Handle not found errors."""
        error_id = ErrorLogger.log_error(error, request)
        
        secure_error = SecureError(
            error_id=error_id,
            message="The requested resource was not found.",
            status_code=HTTP_404_NOT_FOUND,
            error_type="not_found_error"
        )
        
        return JSONResponse(
            status_code=HTTP_404_NOT_FOUND,
            content=secure_error.to_dict()
        )
    
    @staticmethod
    def handle_rate_limit_error(error: Exception, request: Request) -> JSONResponse:
        """Handle rate limit errors."""
        error_id = ErrorLogger.log_error(error, request)
        
        # Extract retry-after from error if available
        retry_after = getattr(error, 'headers', {}).get('Retry-After', '60')
        
        secure_error = SecureError(
            error_id=error_id,
            message=f"Rate limit exceeded. Please try again in {retry_after} seconds.",
            status_code=HTTP_429_TOO_MANY_REQUESTS,
            error_type="rate_limit_error",
            details={"retry_after": retry_after}
        )
        
        headers = {"Retry-After": retry_after}
        
        return JSONResponse(
            status_code=HTTP_429_TOO_MANY_REQUESTS,
            content=secure_error.to_dict(),
            headers=headers
        )
    
    @staticmethod
    def handle_database_error(error: Exception, request: Request) -> JSONResponse:
        """Handle database errors."""
        error_id = ErrorLogger.log_error(
            error, 
            request,
            additional_context={"error_category": "database"}
        )
        
        # Never expose database details in production
        secure_error = SecureError(
            error_id=error_id,
            message="A database error occurred. Please try again later.",
            status_code=HTTP_500_INTERNAL_SERVER_ERROR,
            error_type="database_error"
        )
        
        return JSONResponse(
            status_code=HTTP_500_INTERNAL_SERVER_ERROR,
            content=secure_error.to_dict()
        )
    
    @staticmethod
    def handle_generic_error(error: Exception, request: Request) -> JSONResponse:
        """Handle generic/unhandled errors."""
        error_id = ErrorLogger.log_error(
            error,
            request,
            additional_context={"error_category": "unhandled"}
        )
        
        # Generic message that doesn't expose internals
        secure_error = SecureError(
            error_id=error_id,
            message="An unexpected error occurred. Please try again later.",
            status_code=HTTP_500_INTERNAL_SERVER_ERROR,
            error_type="internal_error"
        )
        
        return JSONResponse(
            status_code=HTTP_500_INTERNAL_SERVER_ERROR,
            content=secure_error.to_dict()
        )


# Exception type mappings for automatic handling
ERROR_HANDLERS = {
    'ValidationError': ProductionErrorHandler.handle_validation_error,
    'AuthenticationError': ProductionErrorHandler.handle_authentication_error,
    'AuthorizationError': ProductionErrorHandler.handle_authorization_error,
    'TooManyRequestsError': ProductionErrorHandler.handle_rate_limit_error,
    'SQLAlchemyError': ProductionErrorHandler.handle_database_error,
    'DatabaseError': ProductionErrorHandler.handle_database_error,
    'ConnectionError': ProductionErrorHandler.handle_database_error,
    'TimeoutError': ProductionErrorHandler.handle_database_error,
}


def get_error_handler(error: Exception):
    """Get appropriate error handler for exception type."""
    error_type = type(error).__name__
    
    # Check for specific handler
    if error_type in ERROR_HANDLERS:
        return ERROR_HANDLERS[error_type]
    
    # Check for HTTPException
    if isinstance(error, HTTPException):
        if error.status_code == 401:
            return ProductionErrorHandler.handle_authentication_error
        elif error.status_code == 403:
            return ProductionErrorHandler.handle_authorization_error
        elif error.status_code == 404:
            return ProductionErrorHandler.handle_not_found_error
        elif error.status_code == 429:
            return ProductionErrorHandler.handle_rate_limit_error
        elif 400 <= error.status_code < 500:
            return ProductionErrorHandler.handle_validation_error
    
    # Default to generic handler
    return ProductionErrorHandler.handle_generic_error


async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Global exception handler for the application."""
    try:
        # Get appropriate handler
        handler = get_error_handler(exc)
        
        # Handle the error
        return handler(exc, request)
        
    except Exception as handler_error:
        # If error handling itself fails, log it and return basic error
        error_id = str(uuid.uuid4())
        logger.critical(
            "Error handler failed",
            error_id=error_id,
            original_error=str(exc),
            handler_error=str(handler_error),
            exc_info=True
        )
        
        # Return minimal safe response
        return JSONResponse(
            status_code=HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {
                    "id": error_id,
                    "type": "critical_error",
                    "message": "A critical error occurred. Please contact support.",
                    "timestamp": datetime.utcnow().isoformat()
                }
            }
        )