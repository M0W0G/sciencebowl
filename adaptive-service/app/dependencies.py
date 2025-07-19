"""
Dependency injection for the Adaptive Practice Service.

Provides dependency injection for database connections, caching, and other services.
"""

from typing import AsyncGenerator
from fastapi import Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import async_session_factory
from app.core.cache import redis_client
from app.services.database_service import DatabaseService
from app.services.points_service import PointsService


async def get_database_session() -> AsyncGenerator[AsyncSession, None]:
    """Get database session with automatic cleanup."""
    async with async_session_factory() as session:
        try:
            yield session
        finally:
            await session.close()


async def get_database_service(
    session: AsyncSession = Depends(get_database_session)
) -> DatabaseService:
    """Get database service instance."""
    return DatabaseService(session)


async def get_points_service(
    session: AsyncSession = Depends(get_database_session)
) -> PointsService:
    """Get points service instance."""
    return PointsService(session)


async def get_redis_client():
    """Get Redis client instance."""
    return redis_client


def verify_user_session(user_id: str, session_id: str):
    """Verify that the user owns the session."""
    # TODO: Implement session ownership verification
    # This should check that the session belongs to the user
    # For now, we'll just validate that both IDs are provided
    if not user_id or not session_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User ID and session ID are required"
        )
    return True


def validate_category_access(user_id: str, category_ids: list[str]):
    """Validate that user has access to the specified categories."""
    # TODO: Implement category access control
    # This could include checking subscriptions, permissions, etc.
    # For now, we'll allow access to all categories
    return True


def rate_limit_check(user_id: str):
    """Check rate limiting for user requests."""
    # TODO: Implement rate limiting using Redis
    # This should track request counts per user and enforce limits
    return True