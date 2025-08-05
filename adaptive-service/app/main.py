"""
FastAPI main application module for Adaptive Practice Service.

This service provides:
- Item Response Theory (IRT) algorithms for ability estimation
- Adaptive question selection for optimal learning challenge
- Multi-dimensional ability modeling across Science Bowl categories
- Performance analytics and progress tracking
- Leaderboard and points calculation systems
"""

import os
import sys
from contextlib import asynccontextmanager
from typing import AsyncGenerator

import structlog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import Counter, Histogram, generate_latest
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

from app.config import get_settings
from app.core.database import init_db, close_db
from app.core.cache import init_redis, close_redis
from app.routers import adaptive, analytics, leaderboards, health
from app.routers.secure_adaptive import router as secure_adaptive_router
from app.security.error_handling import global_exception_handler
from app.security.validation import security_headers

# Configure structured logging
structlog.configure(
    processors=[
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        structlog.processors.UnicodeDecoder(),
        structlog.processors.JSONRenderer()
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
)

logger = structlog.get_logger(__name__)

# Prometheus metrics
REQUEST_COUNT = Counter(
    'adaptive_service_requests_total', 
    'Total requests',
    ['method', 'endpoint', 'status']
)
REQUEST_DURATION = Histogram(
    'adaptive_service_request_duration_seconds',
    'Request duration',
    ['method', 'endpoint']
)
IRT_CALCULATIONS = Counter(
    'adaptive_service_irt_calculations_total',
    'Total IRT calculations performed',
    ['operation_type']
)
QUESTION_SELECTIONS = Counter(
    'adaptive_service_question_selections_total', 
    'Total adaptive question selections',
    ['algorithm_type']
)


class PrometheusMiddleware(BaseHTTPMiddleware):
    """Middleware to collect Prometheus metrics."""
    
    async def dispatch(self, request: Request, call_next):
        method = request.method
        endpoint = request.url.path
        
        with REQUEST_DURATION.labels(method=method, endpoint=endpoint).time():
            response = await call_next(request)
            
        REQUEST_COUNT.labels(
            method=method, 
            endpoint=endpoint, 
            status=response.status_code
        ).inc()
        
        return response


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan manager for startup and shutdown."""
    settings = get_settings()
    
    # Startup
    logger.info("Starting Adaptive Practice Service", version=app.version)
    
    try:
        # Initialize Redis cache first (more reliable)
        await init_redis()
        logger.info("Redis cache initialized")
        
        # Try to initialize database (non-blocking)
        try:
            await init_db()
            logger.info("Database connection initialized")
        except Exception as db_error:
            logger.warning("Database initialization failed - service will run with limited functionality", error=str(db_error))
        
        logger.info("Adaptive Practice Service started successfully")
        
    except Exception as e:
        logger.error("Failed to start service", error=str(e))
        # Don't exit on startup - let service run
        logger.warning("Service starting with limited functionality")
    
    yield
    
    # Shutdown
    logger.info("Shutting down Adaptive Practice Service")
    
    try:
        await close_redis()
        logger.info("Redis connection closed")
        
        await close_db()
        logger.info("Database connection closed")
        
    except Exception as e:
        logger.error("Error during shutdown", error=str(e))
    
    logger.info("Adaptive Practice Service shut down successfully")


# Create FastAPI application
def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    
    app = FastAPI(
        title="Adaptive Practice Service",
        description="""
        Advanced adaptive learning microservice for Science Bowl preparation.
        
        Features:
        - Item Response Theory (IRT) algorithms for ability estimation
        - Multi-dimensional ability modeling across categories  
        - Adaptive question selection for optimal challenge
        - Real-time performance analytics and progress tracking
        - Leaderboard and gamification systems
        
        This service uses sophisticated mathematical models to personalize
        the learning experience and maximize educational outcomes.
        """,
        version="0.1.0",
        openapi_url="/api/v1/openapi.json",
        docs_url="/api/v1/docs",
        redoc_url="/api/v1/redoc",
        lifespan=lifespan
    )
    
    # Add security middleware
    if not settings.debug:
        app.add_middleware(
            TrustedHostMiddleware,
            allowed_hosts=settings.allowed_hosts
        )
    
    # Add CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["*"],
    )
    
    # Add Prometheus metrics middleware
    app.add_middleware(PrometheusMiddleware)
    
    # Include routers
    app.include_router(
        health.router,
        prefix="/api/v1/health",
        tags=["Health"]
    )
    
    # Use secure adaptive router in production
    if not settings.debug:
        app.include_router(
            secure_adaptive_router,
            prefix="/api/v1/adaptive", 
            tags=["Adaptive Learning (Secure)"]
        )
    else:
        app.include_router(
            adaptive.router,
            prefix="/api/v1/adaptive", 
            tags=["Adaptive Learning (Debug)"]
        )
    
    app.include_router(
        analytics.router,
        prefix="/api/v1/analytics",
        tags=["Analytics"]
    )
    
    app.include_router(
        leaderboards.router,
        prefix="/api/v1/leaderboards",
        tags=["Leaderboards"]
    )
    
    @app.get("/metrics")
    async def metrics(request: Request):
        """Prometheus metrics endpoint with security."""
        # Basic protection - in production, use proper auth
        if not settings.debug:
            # Check for internal access token
            auth_header = request.headers.get("Authorization", "")
            expected_token = settings.internal_api_token
            
            if not expected_token or auth_header != f"Bearer {expected_token}":
                raise HTTPException(status_code=401, detail="Unauthorized")
        
        response = Response(generate_latest(), media_type="text/plain")
        
        # Add security headers
        headers = security_headers()
        for header, value in headers.items():
            response.headers[header] = value
        
        return response
    
    # Use secure exception handler
    @app.exception_handler(Exception)
    async def secure_exception_handler(request: Request, exc: Exception):
        """Secure global exception handler."""
        return await global_exception_handler(request, exc)
    
    return app


# Create application instance
app = create_app()


if __name__ == "__main__":
    import uvicorn
    settings = get_settings()
    
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        log_level=settings.log_level.lower(),
        reload=settings.debug
    )