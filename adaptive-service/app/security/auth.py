"""
Authentication and authorization for the Adaptive Practice Service.

Implements JWT token validation with Auth0 and role-based access control.
"""

import time
from typing import Optional, Dict, Any, List
from functools import wraps

import jwt
import httpx
import structlog
from fastapi import HTTPException, Request, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.status import HTTP_401_UNAUTHORIZED, HTTP_403_FORBIDDEN

from app.config import get_settings

logger = structlog.get_logger(__name__)
settings = get_settings()


class AuthenticationError(HTTPException):
    """Custom authentication error."""
    
    def __init__(self, detail: str = "Authentication required"):
        super().__init__(
            status_code=HTTP_401_UNAUTHORIZED,
            detail=detail,
            headers={"WWW-Authenticate": "Bearer"}
        )


class AuthorizationError(HTTPException):
    """Custom authorization error."""
    
    def __init__(self, detail: str = "Insufficient permissions"):
        super().__init__(
            status_code=HTTP_403_FORBIDDEN,
            detail=detail
        )


class JWTBearer(HTTPBearer):
    """Custom JWT Bearer token handler with Auth0 validation."""
    
    def __init__(self, auto_error: bool = True):
        super().__init__(auto_error=auto_error)
        self._jwks_cache = {}
        self._cache_expiry = 0
        self._cache_ttl = 3600  # 1 hour
    
    async def __call__(self, request: Request) -> Optional[str]:
        credentials: HTTPAuthorizationCredentials = await super().__call__(request)
        
        if not credentials:
            if self.auto_error:
                raise AuthenticationError("Missing authentication token")
            return None
            
        if credentials.scheme != "Bearer":
            if self.auto_error:
                raise AuthenticationError("Invalid authentication scheme")
            return None
        
        token = credentials.credentials
        if not await self.verify_jwt(token):
            if self.auto_error:
                raise AuthenticationError("Invalid or expired token")
            return None
            
        return token
    
    async def verify_jwt(self, token: str) -> bool:
        """Verify JWT token with Auth0."""
        # Check if Auth0 is configured
        if not settings.auth0_domain or not settings.auth0_audience:
            logger.warning("Auth0 not configured - skipping JWT verification")
            return not settings.require_auth  # Allow if auth is not required
            
        try:
            # Get JWKS from Auth0
            jwks = await self._get_jwks()
            
            # Decode token header to get key ID
            unverified_header = jwt.get_unverified_header(token)
            kid = unverified_header.get('kid')
            
            if not kid:
                logger.warning("Token missing key ID")
                return False
            
            # Find matching key in JWKS
            key = None
            for jwk_key in jwks.get('keys', []):
                if jwk_key.get('kid') == kid:
                    key = jwt.algorithms.RSAAlgorithm.from_jwk(jwk_key)
                    break
            
            if not key:
                logger.warning("No matching key found for token", kid=kid)
                return False
            
            # Verify token
            payload = jwt.decode(
                token,
                key,
                algorithms=settings.auth0_algorithms,
                audience=settings.auth0_audience,
                issuer=f"https://{settings.auth0_domain}/"
            )
            
            # Additional validation
            if not self._validate_payload(payload):
                return False
            
            logger.debug("Token verified successfully", sub=payload.get('sub'))
            return True
            
        except jwt.ExpiredSignatureError:
            logger.warning("Token has expired")
            return False
        except jwt.InvalidTokenError as e:
            logger.warning("Invalid token", error=str(e))
            return False
        except Exception as e:
            logger.error("Token verification error", error=str(e), exc_info=True)
            return False
    
    async def _get_jwks(self) -> Dict[str, Any]:
        """Get JSON Web Key Set from Auth0 with caching."""
        if not settings.auth0_domain:
            raise AuthenticationError("Auth0 domain not configured")
            
        current_time = time.time()
        
        # Check cache
        if (self._jwks_cache and 
            current_time < self._cache_expiry):
            return self._jwks_cache
        
        # Fetch fresh JWKS
        try:
            jwks_url = f"https://{settings.auth0_domain}/.well-known/jwks.json"
            
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(10.0),
                limits=httpx.Limits(max_connections=10)
            ) as client:
                response = await client.get(jwks_url)
                response.raise_for_status()
                
                jwks = response.json()
                
                # Update cache
                self._jwks_cache = jwks
                self._cache_expiry = current_time + self._cache_ttl
                
                logger.debug("JWKS refreshed successfully")
                return jwks
                
        except Exception as e:
            logger.error("Failed to fetch JWKS", error=str(e), exc_info=True)
            
            # Return cached version if available
            if self._jwks_cache:
                logger.warning("Using stale JWKS cache")
                return self._jwks_cache
            
            raise AuthenticationError("Unable to verify token")
    
    def _validate_payload(self, payload: Dict[str, Any]) -> bool:
        """Additional payload validation."""
        # Check required claims
        required_claims = ['sub', 'iat', 'exp']
        for claim in required_claims:
            if claim not in payload:
                logger.warning("Missing required claim", claim=claim)
                return False
        
        # Check token is not from future
        issued_at = payload.get('iat', 0)
        if issued_at > time.time() + 300:  # 5 minute tolerance
            logger.warning("Token issued in future", iat=issued_at)
            return False
        
        return True


class User:
    """User model for authenticated requests."""
    
    def __init__(self, token_payload: Dict[str, Any]):
        self.sub = token_payload.get('sub', '')
        self.email = token_payload.get('email', '')
        self.name = token_payload.get('name', '')
        self.roles = token_payload.get('https://yourdomain.com/roles', [])
        self.permissions = token_payload.get('https://yourdomain.com/permissions', [])
        self.metadata = token_payload.get('https://yourdomain.com/user_metadata', {})
        self.app_metadata = token_payload.get('https://yourdomain.com/app_metadata', {})
        self._raw_payload = token_payload
    
    def has_role(self, role: str) -> bool:
        """Check if user has specific role."""
        return role in self.roles
    
    def has_permission(self, permission: str) -> bool:
        """Check if user has specific permission."""
        return permission in self.permissions
    
    def has_any_role(self, roles: List[str]) -> bool:
        """Check if user has any of the specified roles."""
        return any(role in self.roles for role in roles)
    
    def has_any_permission(self, permissions: List[str]) -> bool:
        """Check if user has any of the specified permissions."""
        return any(perm in self.permissions for perm in permissions)
    
    @property
    def is_admin(self) -> bool:
        """Check if user is admin."""
        return self.has_role('admin') or self.has_permission('admin:all')
    
    @property
    def is_teacher(self) -> bool:
        """Check if user is teacher."""
        return (self.has_role('teacher') or 
                self.has_role('admin') or 
                self.has_permission('teach:all'))


# Global JWT bearer instance
jwt_bearer = JWTBearer()


async def get_current_user(
    request: Request,
    token: str = Depends(jwt_bearer)
) -> User:
    """Get current authenticated user from JWT token."""
    try:
        # Decode token to get payload
        # Note: Token is already verified by JWTBearer
        payload = jwt.decode(
            token, 
            options={"verify_signature": False}  # Already verified
        )
        
        user = User(payload)
        
        # Store user in request state for logging
        request.state.user = user
        
        logger.debug(
            "User authenticated",
            user_id=user.sub,
            email=user.email,
            roles=user.roles
        )
        
        return user
        
    except Exception as e:
        logger.error("Error creating user from token", error=str(e))
        raise AuthenticationError("Invalid token payload")


async def get_optional_user(
    request: Request
) -> Optional[User]:
    """Get current user if authenticated, otherwise None."""
    try:
        # Create non-auto-error JWT bearer for optional auth
        optional_bearer = JWTBearer(auto_error=False)
        token = await optional_bearer(request)
        
        if not token:
            return None
            
        return await get_current_user(request, token)
        
    except (AuthenticationError, AuthorizationError):
        return None
    except Exception as e:
        logger.warning("Error in optional authentication", error=str(e))
        return None


def require_permission(permission: str):
    """Decorator to require specific permission."""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Extract user from kwargs
            user = None
            for key, value in kwargs.items():
                if isinstance(value, User):
                    user = value
                    break
            
            if not user:
                raise AuthenticationError("Authentication required")
            
            if not user.has_permission(permission):
                logger.warning(
                    "Permission denied",
                    user_id=user.sub,
                    required_permission=permission,
                    user_permissions=user.permissions
                )
                raise AuthorizationError(f"Missing required permission: {permission}")
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator


def require_role(role: str):
    """Decorator to require specific role."""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Extract user from kwargs
            user = None
            for key, value in kwargs.items():
                if isinstance(value, User):
                    user = value
                    break
            
            if not user:
                raise AuthenticationError("Authentication required")
            
            if not user.has_role(role):
                logger.warning(
                    "Role denied", 
                    user_id=user.sub,
                    required_role=role,
                    user_roles=user.roles
                )
                raise AuthorizationError(f"Missing required role: {role}")
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator


def require_admin(func):
    """Decorator to require admin role."""
    @wraps(func)
    async def wrapper(*args, **kwargs):
        # Extract user from kwargs
        user = None
        for key, value in kwargs.items():
            if isinstance(value, User):
                user = value
                break
        
        if not user:
            raise AuthenticationError("Authentication required")
        
        if not user.is_admin:
            logger.warning("Admin access denied", user_id=user.sub)
            raise AuthorizationError("Admin access required")
        
        return await func(*args, **kwargs)
    return wrapper


def require_user_or_admin(user_id_param: str = "user_id"):
    """Decorator to require user owns resource or is admin."""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Extract user and user_id from kwargs
            user = None
            target_user_id = None
            
            for key, value in kwargs.items():
                if isinstance(value, User):
                    user = value
                elif key == user_id_param:
                    target_user_id = value
            
            if not user:
                raise AuthenticationError("Authentication required")
            
            # Allow if admin or user accessing their own data
            if not (user.is_admin or user.sub == target_user_id):
                logger.warning(
                    "Access denied - not owner or admin",
                    user_id=user.sub,
                    target_user_id=target_user_id
                )
                raise AuthorizationError("Access denied")
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator