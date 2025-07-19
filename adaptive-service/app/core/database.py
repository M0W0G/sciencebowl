"""
Database connection and session management for the Adaptive Practice Service.

Uses SQLAlchemy with async support to connect to the shared PostgreSQL database.
"""

import asyncio
from typing import Optional

import structlog
from sqlalchemy import MetaData, create_engine, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

from app.config import get_settings

logger = structlog.get_logger(__name__)

# Global variables for database connections
async_engine = None
async_session_factory = None
sync_engine = None
sync_session_factory = None

# Base class for SQLAlchemy models
Base = declarative_base()


async def init_db() -> None:
    """Initialize database connections and session factories."""
    global async_engine, async_session_factory, sync_engine, sync_session_factory
    
    settings = get_settings()
    
    try:
        # Create async engine for main operations
        async_engine = create_async_engine(
            settings.database_url.replace("postgresql://", "postgresql+asyncpg://"),
            pool_size=settings.database_pool_size,
            max_overflow=settings.database_pool_overflow,
            pool_pre_ping=True,
            echo=settings.debug,
            connect_args={"ssl": False}
        )
        
        # Create async session factory
        async_session_factory = async_sessionmaker(
            async_engine,
            class_=AsyncSession,
            expire_on_commit=False
        )
        
        # Create sync engine for migrations and maintenance
        sync_engine = create_engine(
            settings.database_url,
            pool_size=5,
            max_overflow=10,
            pool_pre_ping=True,
            echo=settings.debug,
        )
        
        # Create sync session factory
        sync_session_factory = sessionmaker(
            sync_engine,
            autocommit=False,
            autoflush=False
        )
        
        # Test the connection
        async with async_engine.begin() as conn:
            await conn.execute(text("SELECT 1"))
        
        logger.info("Database connection initialized successfully")
        
    except Exception as e:
        logger.error("Failed to initialize database connection", error=str(e))
        raise


async def close_db() -> None:
    """Close database connections."""
    global async_engine, sync_engine
    
    try:
        if async_engine:
            await async_engine.dispose()
            logger.info("Async database engine disposed")
        
        if sync_engine:
            sync_engine.dispose()
            logger.info("Sync database engine disposed")
            
    except Exception as e:
        logger.error("Error closing database connections", error=str(e))


async def get_db() -> AsyncSession:
    """
    Dependency to get database session.
    
    Yields:
        AsyncSession: Database session
    """
    if not async_session_factory:
        raise RuntimeError("Database not initialized. Call init_db() first.")
    
    async with async_session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


def get_sync_db():
    """
    Get synchronous database session for migrations and maintenance.
    
    Yields:
        Session: Synchronous database session
    """
    if not sync_session_factory:
        raise RuntimeError("Database not initialized. Call init_db() first.")
    
    session = sync_session_factory()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


async def health_check() -> bool:
    """
    Check database health.
    
    Returns:
        bool: True if database is healthy, False otherwise
    """
    try:
        if not async_engine:
            return False
            
        async with async_engine.begin() as conn:
            result = await conn.execute(text("SELECT 1"))
            return result.scalar() == 1
            
    except Exception as e:
        logger.error("Database health check failed", error=str(e))
        return False


class DatabaseManager:
    """Database manager for handling connections and transactions."""
    
    def __init__(self):
        self.settings = get_settings()
    
    async def execute_query(self, query: str, params: Optional[dict] = None) -> any:
        """
        Execute a raw SQL query.
        
        Args:
            query: SQL query string
            params: Query parameters
            
        Returns:
            Query result
        """
        async with async_session_factory() as session:
            try:
                result = await session.execute(text(query), params or {})
                await session.commit()
                return result
            except Exception:
                await session.rollback()
                raise
    
    async def execute_transaction(self, operations: list) -> None:
        """
        Execute multiple operations in a transaction.
        
        Args:
            operations: List of operations to execute
        """
        async with async_session_factory() as session:
            try:
                async with session.begin():
                    for operation in operations:
                        await operation(session)
                        
            except Exception:
                await session.rollback()
                raise


# Create global database manager instance
db_manager = DatabaseManager()