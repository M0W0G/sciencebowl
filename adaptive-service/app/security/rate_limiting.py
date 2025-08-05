"""
Rate limiting and DoS protection for the Adaptive Practice Service.

Implements distributed rate limiting with Redis backend and multiple
rate limit strategies to prevent abuse.
"""

import time
import asyncio
from typing import Dict, Optional, Tuple, Any
from functools import wraps
from dataclasses import dataclass
from enum import Enum

import structlog
from fastapi import Request, HTTPException
from starlette.status import HTTP_429_TOO_MANY_REQUESTS

from app.core.cache import cache_manager

logger = structlog.get_logger(__name__)


class RateLimitStrategy(Enum):
    """Rate limiting strategies."""
    TOKEN_BUCKET = "token_bucket"
    SLIDING_WINDOW = "sliding_window"
    FIXED_WINDOW = "fixed_window"


@dataclass
class RateLimit:
    """Rate limit configuration."""
    requests: int
    window: int  # seconds
    strategy: RateLimitStrategy = RateLimitStrategy.SLIDING_WINDOW
    burst_requests: Optional[int] = None  # For token bucket


class TooManyRequestsError(HTTPException):
    """Rate limit exceeded error."""
    
    def __init__(self, retry_after: int, detail: str = "Rate limit exceeded"):
        super().__init__(
            status_code=HTTP_429_TOO_MANY_REQUESTS,
            detail=detail,
            headers={"Retry-After": str(retry_after)}
        )


class RateLimiter:
    """Advanced rate limiter with multiple strategies."""
    
    def __init__(self):
        self.local_cache: Dict[str, Dict[str, Any]] = {}
        self.cache_ttl = 300  # 5 minutes
    
    async def is_allowed(
        self,
        key: str,
        rate_limit: RateLimit,
        increment: bool = True
    ) -> Tuple[bool, int]:
        """
        Check if request is allowed under rate limit.
        
        Returns:
            Tuple of (is_allowed, retry_after_seconds)
        """
        try:
            if rate_limit.strategy == RateLimitStrategy.SLIDING_WINDOW:
                return await self._sliding_window_check(key, rate_limit, increment)
            elif rate_limit.strategy == RateLimitStrategy.TOKEN_BUCKET:
                return await self._token_bucket_check(key, rate_limit, increment)
            else:  # FIXED_WINDOW
                return await self._fixed_window_check(key, rate_limit, increment)
                
        except Exception as e:
            logger.error("Rate limit check failed", key=key, error=str(e))
            # Fail open - allow request but log error
            return True, 0
    
    async def _sliding_window_check(
        self,
        key: str,
        rate_limit: RateLimit,
        increment: bool
    ) -> Tuple[bool, int]:
        """Sliding window rate limit check."""
        now = int(time.time())
        window_start = now - rate_limit.window
        
        # Try Redis first, fall back to local cache
        try:
            # Use Redis pipeline for atomic operations
            pipe_commands = [
                ("ZREMRANGEBYSCORE", key, 0, window_start),
                ("ZCARD", key),
                ("EXPIRE", key, rate_limit.window + 60)  # Extra TTL buffer
            ]
            
            if increment:
                pipe_commands.insert(-1, ("ZADD", key, now, f"{now}:{id(object())}"))
            
            results = await cache_manager.pipeline_execute(pipe_commands)
            
            if increment:
                current_count = results[1] + 1  # ZCARD result + new item
            else:
                current_count = results[1]  # Just ZCARD result
            
            is_allowed = current_count <= rate_limit.requests
            retry_after = rate_limit.window if not is_allowed else 0
            
            return is_allowed, retry_after
            
        except Exception as e:
            logger.warning("Redis rate limit failed, using local cache", error=str(e))
            return await self._local_sliding_window_check(key, rate_limit, increment)
    
    async def _local_sliding_window_check(
        self,
        key: str,
        rate_limit: RateLimit,
        increment: bool
    ) -> Tuple[bool, int]:
        """Local cache sliding window check."""
        now = time.time()
        window_start = now - rate_limit.window
        
        # Clean up old entries
        if key in self.local_cache:
            timestamps = self.local_cache[key].get('timestamps', [])
            self.local_cache[key]['timestamps'] = [
                ts for ts in timestamps if ts > window_start
            ]
        else:
            self.local_cache[key] = {'timestamps': [], 'last_cleanup': now}
        
        timestamps = self.local_cache[key]['timestamps']
        
        if increment:
            timestamps.append(now)
        
        is_allowed = len(timestamps) <= rate_limit.requests
        retry_after = rate_limit.window if not is_allowed else 0
        
        return is_allowed, retry_after
    
    async def _token_bucket_check(
        self,
        key: str,
        rate_limit: RateLimit,
        increment: bool
    ) -> Tuple[bool, int]:
        """Token bucket rate limit check."""
        now = time.time()
        burst_requests = rate_limit.burst_requests or rate_limit.requests * 2
        refill_rate = rate_limit.requests / rate_limit.window
        
        try:
            # Get current bucket state
            bucket_data = await cache_manager.get_json(f"bucket:{key}")
            
            if bucket_data:
                tokens = bucket_data['tokens']
                last_refill = bucket_data['last_refill']
            else:
                tokens = burst_requests
                last_refill = now
            
            # Refill tokens based on time elapsed
            time_elapsed = now - last_refill
            tokens_to_add = time_elapsed * refill_rate
            tokens = min(burst_requests, tokens + tokens_to_add)
            
            # Check if request can be served
            is_allowed = tokens >= 1.0 if increment else True
            
            if increment and is_allowed:
                tokens -= 1.0
            
            # Save updated bucket state
            await cache_manager.set_json(
                f"bucket:{key}",
                {'tokens': tokens, 'last_refill': now},
                ttl=rate_limit.window + 60
            )
            
            retry_after = max(0, int((1.0 - tokens) / refill_rate)) if not is_allowed else 0
            
            return is_allowed, retry_after
            
        except Exception as e:
            logger.warning("Token bucket check failed", error=str(e))
            # Fall back to simple check
            return True, 0
    
    async def _fixed_window_check(
        self,
        key: str,
        rate_limit: RateLimit,
        increment: bool
    ) -> Tuple[bool, int]:
        """Fixed window rate limit check."""
        now = int(time.time())
        window = now // rate_limit.window
        window_key = f"{key}:{window}"
        
        try:
            current_count = await cache_manager.get_counter(window_key) or 0
            
            if increment:
                current_count = await cache_manager.increment_counter(
                    window_key, 
                    ttl=rate_limit.window
                )
            
            is_allowed = current_count <= rate_limit.requests
            
            # Calculate retry after (time until next window)
            next_window = (window + 1) * rate_limit.window
            retry_after = next_window - now if not is_allowed else 0
            
            return is_allowed, retry_after
            
        except Exception as e:
            logger.warning("Fixed window check failed", error=str(e))
            return True, 0


# Global rate limiter instance
rate_limiter = RateLimiter()


# Common rate limit configurations
RATE_LIMITS = {
    'default': RateLimit(requests=100, window=60),  # 100 per minute
    'strict': RateLimit(requests=20, window=60),    # 20 per minute
    'burst': RateLimit(
        requests=60, 
        window=60, 
        strategy=RateLimitStrategy.TOKEN_BUCKET,
        burst_requests=120
    ),
    'session_start': RateLimit(requests=5, window=60),   # 5 sessions per minute
    'response_submit': RateLimit(requests=300, window=60), # 5 per second burst
    'ability_check': RateLimit(requests=30, window=60),   # 30 per minute
}


def get_rate_limit_key(request: Request, identifier: str = None) -> str:
    """Generate rate limit key from request."""
    # Try to get user ID from request state (set by auth middleware)
    user_id = getattr(request.state, 'user', {}).get('sub') if hasattr(request.state, 'user') else None
    
    if user_id:
        key = f"user:{user_id}"
    elif identifier:
        key = f"id:{identifier}"
    else:
        # Fall back to IP address
        client_ip = request.client.host if request.client else "unknown"
        forwarded_for = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        ip = forwarded_for or client_ip
        key = f"ip:{ip}"
    
    return key


def rate_limit(
    limit_name: str = 'default',
    custom_limit: Optional[RateLimit] = None,
    key_suffix: str = ""
):
    """Rate limiting decorator."""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Extract request from args/kwargs
            request = None
            for arg in args:
                if isinstance(arg, Request):
                    request = arg
                    break
            
            if not request:
                # If no request found, skip rate limiting
                return await func(*args, **kwargs)
            
            # Get rate limit configuration
            rate_limit_config = custom_limit or RATE_LIMITS.get(limit_name, RATE_LIMITS['default'])
            
            # Generate rate limit key
            base_key = get_rate_limit_key(request)
            full_key = f"ratelimit:{func.__name__}:{base_key}"
            if key_suffix:
                full_key += f":{key_suffix}"
            
            # Check rate limit
            is_allowed, retry_after = await rate_limiter.is_allowed(
                full_key,
                rate_limit_config,
                increment=True
            )
            
            if not is_allowed:
                logger.warning(
                    "Rate limit exceeded",
                    key=full_key,
                    function=func.__name__,
                    retry_after=retry_after
                )
                raise TooManyRequestsError(
                    retry_after=retry_after,
                    detail=f"Rate limit exceeded. Try again in {retry_after} seconds."
                )
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator


async def check_rate_limit(
    request: Request,
    limit_name: str = 'default',
    key_suffix: str = "",
    increment: bool = True
) -> None:
    """Standalone rate limit check."""
    rate_limit_config = RATE_LIMITS.get(limit_name, RATE_LIMITS['default'])
    
    base_key = get_rate_limit_key(request)
    full_key = f"ratelimit:manual:{base_key}"
    if key_suffix:
        full_key += f":{key_suffix}"
    
    is_allowed, retry_after = await rate_limiter.is_allowed(
        full_key,
        rate_limit_config,
        increment=increment
    )
    
    if not is_allowed:
        raise TooManyRequestsError(
            retry_after=retry_after,
            detail=f"Rate limit exceeded. Try again in {retry_after} seconds."
        )


# IP-based rate limiting for unauthenticated requests
async def ip_rate_limit(
    request: Request,
    requests: int = 20,
    window: int = 60
) -> None:
    """IP-based rate limiting for unauthenticated requests."""
    client_ip = request.client.host if request.client else "unknown"
    forwarded_for = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    ip = forwarded_for or client_ip
    
    # Be more restrictive for unknown IPs
    if ip == "unknown":
        requests = min(requests, 5)
    
    custom_limit = RateLimit(requests=requests, window=window)
    key = f"ratelimit:ip:{ip}"
    
    is_allowed, retry_after = await rate_limiter.is_allowed(
        key,
        custom_limit,
        increment=True
    )
    
    if not is_allowed:
        logger.warning("IP rate limit exceeded", ip=ip, retry_after=retry_after)
        raise TooManyRequestsError(
            retry_after=retry_after,
            detail="Too many requests from this IP address"
        )