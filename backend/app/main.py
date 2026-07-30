"""
FastAPI application entry point.

Startup sequence:
  1. Create DB tables (idempotent).
  2. Call build_system() exactly once via startup.initialise_ai_system().
  3. Mount all routers.
  4. Add middleware.

This file contains zero AI logic — it is pure FastAPI wiring.
"""
import logging
import logging.config

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import auth, chat, health, policies, sessions, upload, config_endpoint, tts, claims
from app.core.config import get_settings
from app.core.startup import initialise_ai_system
from app.middleware.error_middleware import ErrorMiddleware
from app.middleware.logging_middleware import LoggingMiddleware
from app.models.database import Base, engine
from app.models import Policy  # noqa: F401 — ensures table is created

# ── Logging configuration ─────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("policylens")
settings = get_settings()


# ── Lifespan (startup / shutdown) ────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ───────────────────────────────────────────────
    logger.info("Creating database tables …")
    Base.metadata.create_all(bind=engine)

    # ── Migrate: add analysis columns if missing ──────────────
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            existing = [row[1] for row in conn.execute(text("PRAGMA table_info(policies)"))]
            for col, col_type in [
                ("summary",           "TEXT"),
                ("key_benefits",      "TEXT"),
                ("exclusions",        "TEXT"),
                ("important_clauses", "TEXT"),
            ]:
                if col not in existing:
                    conn.execute(text(f"ALTER TABLE policies ADD COLUMN {col} {col_type}"))
                    logger.info("Migrated: added column '%s' to policies.", col)
            conn.commit()
    except Exception as mig_exc:
        logger.warning("Migration step failed (non-fatal): %s", mig_exc)

    logger.info("Initialising AI system …")
    initialise_ai_system()

    yield

    # ── Shutdown ──────────────────────────────────────────────
    logger.info("Shutting down PolicyGuard AI backend.")


# ── FastAPI app ───────────────────────────────────────────────────────────────

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Production-ready REST API for PolicyGuard AI multi-agent system.\n\n"
        "## Authentication\n"
        "All `/api/*` endpoints require a Bearer JWT token obtained from `POST /auth/login`.\n\n"
        "## Workflow\n"
        "1. `POST /auth/register` — create an account.\n"
        "2. `POST /auth/login` — get your token.\n"
        "3. `POST /api/upload` — ingest your policy PDF.\n"
        "4. `POST /api/new-session` — create a chat session.\n"
        "5. `POST /api/chat` — ask questions.\n"
        "6. `GET  /api/session/{id}` — retrieve history.\n"
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

# ── Middleware (order matters — outermost first) ──────────────────────────────
app.add_middleware(ErrorMiddleware)
app.add_middleware(LoggingMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Validation error handler ─────────────────────────────────────────────────

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = [
        {"field": ".".join(str(loc) for loc in e["loc"]), "message": e["msg"]}
        for e in exc.errors()
    ]
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"success": False, "detail": "Validation error.", "errors": errors},
    )


# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(upload.router)
app.include_router(policies.router)
app.include_router(sessions.router)
app.include_router(config_endpoint.router)
app.include_router(tts.router)
app.include_router(claims.router)
