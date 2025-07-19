"""
Redis cache configuration and utilities for the Adaptive Practice Service.

Provides caching for:
- User ability states
- Question metadata
- Session contexts
- Leaderboard data
"""

import json
from typing import Any, Optional, Union
from datetime import datetime, timedelta

import redis.asyncio as redis
import structlog

from app.config import get_settings

logger = structlog.get_logger(__name__)

# Global Redis connection
redis_client: Optional[redis.Redis] = None


async def init_redis() -> None:
    """Initialize Redis connection."""
    global redis_client
    
    settings = get_settings()
    
    try:
        redis_client = redis.from_url(
            settings.redis_url,
            password=settings.redis_password,
            decode_responses=True,
            retry_on_timeout=True,
            socket_connect_timeout=5,
            socket_timeout=5
        )
        
        # Test the connection
        await redis_client.ping()
        
        logger.info("Redis connection initialized successfully")
        
    except Exception as e:
        logger.error("Failed to initialize Redis connection", error=str(e))
        raise


async def close_redis() -> None:
    """Close Redis connection."""
    global redis_client
    
    try:
        if redis_client:
            await redis_client.close()
            logger.info("Redis connection closed")
            
    except Exception as e:
        logger.error("Error closing Redis connection", error=str(e))


async def health_check() -> bool:
    """
    Check Redis health.
    
    Returns:
        bool: True if Redis is healthy, False otherwise
    """
    try:
        if not redis_client:
            return False
            
        pong = await redis_client.ping()
        return pong is True
        
    except Exception as e:
        logger.error("Redis health check failed", error=str(e))
        return False


class CacheManager:
    """Cache manager for handling Redis operations."""
    
    def __init__(self):
        self.settings = get_settings()
        self.default_ttl = self.settings.cache_ttl
    
    async def get(self, key: str) -> Optional[Any]:
        """
        Get value from cache.
        
        Args:
            key: Cache key
            
        Returns:
            Cached value or None if not found
        """
        try:
            if not redis_client:
                return None
                
            value = await redis_client.get(key)
            if value is not None:
                return json.loads(value)
            return None
            
        except Exception as e:
            logger.error("Cache get error", key=key, error=str(e))
            return None
    
    async def set(
        self,
        key: str,
        value: Any,
        ttl: Optional[int] = None
    ) -> bool:
        """
        Set value in cache.
        
        Args:
            key: Cache key
            value: Value to cache
            ttl: Time to live in seconds (defaults to config value)
            
        Returns:
            True if successful, False otherwise
        """
        try:
            if not redis_client:
                return False
                
            serialized_value = json.dumps(value, default=str)
            await redis_client.setex(
                key,
                ttl or self.default_ttl,
                serialized_value
            )
            return True
            
        except Exception as e:
            logger.error("Cache set error", key=key, error=str(e))
            return False
    
    async def delete(self, key: str) -> bool:
        """
        Delete value from cache.
        
        Args:
            key: Cache key
            
        Returns:
            True if successful, False otherwise
        """
        try:
            if not redis_client:
                return False
                
            await redis_client.delete(key)
            return True
            
        except Exception as e:
            logger.error("Cache delete error", key=key, error=str(e))
            return False
    
    async def exists(self, key: str) -> bool:
        """
        Check if key exists in cache.
        
        Args:
            key: Cache key
            
        Returns:
            True if key exists, False otherwise
        """
        try:
            if not redis_client:
                return False
                
            return await redis_client.exists(key) > 0
            
        except Exception as e:
            logger.error("Cache exists error", key=key, error=str(e))
            return False
    
    async def increment(self, key: str, amount: int = 1, ttl: Optional[int] = None) -> Optional[int]:
        """
        Increment counter in cache.
        
        Args:
            key: Cache key
            amount: Amount to increment
            ttl: Time to live in seconds
            
        Returns:
            New value or None if error
        """
        try:
            if not redis_client:
                return None
                
            pipe = redis_client.pipeline()
            pipe.incrby(key, amount)
            if ttl:
                pipe.expire(key, ttl)
            
            results = await pipe.execute()
            return results[0]
            
        except Exception as e:
            logger.error("Cache increment error", key=key, error=str(e))
            return None
    
    # Specialized cache methods for adaptive practice
    
    async def get_user_ability(self, user_id: str) -> Optional[dict]:
        """Get cached user ability state."""
        return await self.get(f"user_ability:{user_id}")
    
    async def set_user_ability(self, user_id: str, abilities: dict, ttl: int = 3600) -> bool:
        """Cache user ability state for 1 hour."""
        return await self.set(f"user_ability:{user_id}", abilities, ttl)
    
    async def get_question_difficulty(self, question_id: str) -> Optional[dict]:
        """Get cached question difficulty parameters."""
        return await self.get(f"question_difficulty:{question_id}")
    
    async def set_question_difficulty(
        self,
        question_id: str,
        difficulty_params: dict,
        ttl: int = 86400  # 24 hours
    ) -> bool:
        """Cache question difficulty parameters."""
        return await self.set(f"question_difficulty:{question_id}", difficulty_params, ttl)
    
    async def get_session_context(self, session_id: str) -> Optional[dict]:
        """Get cached session context."""
        return await self.get(f"session_context:{session_id}")
    
    async def set_session_context(
        self,
        session_id: str,
        context: dict,
        ttl: int = 3600  # 1 hour
    ) -> bool:
        """Cache session context."""
        return await self.set(f"session_context:{session_id}", context, ttl)
    
    async def get_leaderboard(
        self,
        category_id: Optional[str],
        period: str
    ) -> Optional[list]:
        """Get cached leaderboard data."""
        key = f"leaderboard:{category_id or 'global'}:{period}"
        return await self.get(key)
    
    async def set_leaderboard(
        self,
        category_id: Optional[str],
        period: str,
        data: list,
        ttl: int = 300  # 5 minutes
    ) -> bool:
        """Cache leaderboard data."""
        key = f"leaderboard:{category_id or 'global'}:{period}"
        return await self.set(key, data, ttl)
    
    async def invalidate_user_cache(self, user_id: str) -> None:
        """Invalidate all cache entries for a user."""
        patterns = [
            f"user_ability:{user_id}",
            f"session_context:*:{user_id}",
            f"leaderboard:*"  # Invalidate leaderboards when user data changes
        ]
        
        try:
            if redis_client:
                for pattern in patterns:
                    if "*" in pattern:
                        # Use scan for pattern matching
                        async for key in redis_client.scan_iter(match=pattern):
                            await redis_client.delete(key)
                    else:
                        await redis_client.delete(pattern)
                        
        except Exception as e:
            logger.error("Cache invalidation error", user_id=user_id, error=str(e))


# Create global cache manager instance
cache_manager = CacheManager()