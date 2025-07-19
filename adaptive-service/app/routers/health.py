"""
Health check endpoints for the Adaptive Practice Service.

Provides endpoints for monitoring service health, dependencies,
and readiness for load balancers and orchestration systems.
"""

from datetime import datetime
from typing import Dict, Any

import structlog
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.database import health_check as db_health_check
from app.core.cache import health_check as redis_health_check
from app.config import get_settings

logger = structlog.get_logger(__name__)
router = APIRouter()


class HealthResponse(BaseModel):
    """Health check response model."""
    status: str
    timestamp: datetime
    version: str
    services: Dict[str, Dict[str, Any]]


class ReadinessResponse(BaseModel):
    """Readiness check response model."""
    ready: bool
    timestamp: datetime
    checks: Dict[str, bool]


@router.get("/", response_model=HealthResponse)
async def health_check():
    """
    Basic health check endpoint.
    
    Returns service status and basic information.
    Always returns 200 OK unless the service is completely down.
    """
    settings = get_settings()
    
    return HealthResponse(
        status="healthy",
        timestamp=datetime.utcnow(),
        version="0.1.0",
        services={
            "adaptive_service": {
                "status": "healthy",
                "description": "Adaptive Practice Service is running"
            }
        }
    )


@router.get("/ready", response_model=ReadinessResponse)
async def readiness_check():
    """
    Readiness check endpoint for load balancers.
    
    Checks all dependencies and returns 200 only if all are healthy.
    Used by Kubernetes and other orchestration systems.
    """
    checks = {}
    all_ready = True
    
    # Check database connection
    try:
        db_healthy = await db_health_check()
        checks["database"] = db_healthy
        if not db_healthy:
            all_ready = False
    except Exception as e:
        logger.error("Database readiness check failed", error=str(e))
        checks["database"] = False
        all_ready = False
    
    # Check Redis connection
    try:
        redis_healthy = await redis_health_check()
        checks["redis"] = redis_healthy
        if not redis_healthy:
            all_ready = False
    except Exception as e:
        logger.error("Redis readiness check failed", error=str(e))
        checks["redis"] = False
        all_ready = False
    
    response = ReadinessResponse(
        ready=all_ready,
        timestamp=datetime.utcnow(),
        checks=checks
    )
    
    if not all_ready:
        raise HTTPException(
            status_code=503,
            detail="Service is not ready"
        )
    
    return response


@router.get("/live")
async def liveness_check():
    """
    Liveness check endpoint for orchestration systems.
    
    Simple endpoint that returns 200 if the service process is alive.
    Used by Kubernetes liveness probes.
    """
    return {"status": "alive", "timestamp": datetime.utcnow()}


@router.get("/metrics/summary")
async def metrics_summary():
    """
    Summary of key service metrics.
    
    Provides high-level metrics for monitoring dashboards.
    """
    # In a production environment, you would collect actual metrics
    # For now, return placeholder data
    
    return {
        "timestamp": datetime.utcnow(),
        "metrics": {
            "active_sessions": 0,  # Would be actual count
            "questions_served_today": 0,  # Would be actual count
            "average_response_time_ms": 0,  # Would be actual average
            "cache_hit_rate": 0.0,  # Would be actual rate
            "error_rate": 0.0  # Would be actual rate
        },
        "health": {
            "cpu_usage": 0.0,  # Would be actual usage
            "memory_usage": 0.0,  # Would be actual usage
            "disk_usage": 0.0  # Would be actual usage
        }
    }