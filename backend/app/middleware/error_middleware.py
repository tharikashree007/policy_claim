"""
Global exception middleware — converts unhandled exceptions into
consistent JSON error responses.  Specific HTTP exceptions are passed
through unchanged (FastAPI handles them natively).
"""
import logging

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger("policylens.errors")


class ErrorMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            logger.error("Unhandled exception for %s %s: %s",
                         request.method, request.url.path, exc, exc_info=True)
            return JSONResponse(
                status_code=500,
                content={
                    "success": False,
                    "detail": "An internal server error occurred. Please try again.",
                },
            )
