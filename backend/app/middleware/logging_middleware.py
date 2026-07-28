"""
Request / response logging middleware.
Logs: method, path, status code, and wall-clock execution time.
"""
import logging
import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

logger = logging.getLogger("policylens.access")


class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception as exc:
            elapsed = (time.perf_counter() - start) * 1000
            logger.error(
                "%s %s — EXCEPTION after %.1f ms: %s",
                request.method,
                request.url.path,
                elapsed,
                exc,
                exc_info=True,
            )
            raise

        elapsed = (time.perf_counter() - start) * 1000
        logger.info(
            "%s %s %s — %.1f ms",
            request.method,
            request.url.path,
            response.status_code,
            elapsed,
        )
        return response
