"""
Application startup — calls build_system() exactly once and stores the
orchestrator as a module-level singleton.  Every request reuses it.

The AI system lives one directory above backend/ (in policy-lens-ai/).
We add it to sys.path here so all existing imports resolve correctly.
"""
import logging
import os
import sys

logger = logging.getLogger(__name__)

# ── Singleton container ───────────────────────────────────────────────────────

_orchestrator = None
_rag_pipeline = None
_pretty_printer = None
_ai_config = None
_is_ready: bool = False


def _add_ai_to_path() -> None:
    """
    Insert the policy-lens-ai directory at the front of sys.path so that
    `from agents.orchestrator import OrchestratorAgent` etc. work exactly
    as they do when running main.py directly.

    Directory layout:
        Policy_Claim/
        ├── policy-lens-ai/   ← AI system root (added to sys.path)
        └── backend/          ← this file lives at backend/app/core/startup.py
    """
    # this file  : <root>/backend/app/core/startup.py
    # backend/   : <root>/backend
    # root/      : <root>   (Policy_Claim/)
    # ai_dir     : <root>/policy-lens-ai
    this_file   = os.path.abspath(__file__)
    core_dir    = os.path.dirname(this_file)          # .../backend/app/core
    app_dir     = os.path.dirname(core_dir)           # .../backend/app
    backend_dir = os.path.dirname(app_dir)            # .../backend
    root_dir    = os.path.dirname(backend_dir)        # Policy_Claim/

    ai_dir = os.path.join(root_dir, "policy-lens-ai")

    # Also try PYTHONPATH env override for Docker deployments
    env_ai = os.environ.get("POLICY_LENS_AI_PATH")
    if env_ai and os.path.isdir(env_ai):
        ai_dir = env_ai

    if not os.path.isdir(ai_dir):
        logger.warning(
            "policy-lens-ai directory not found at expected path: %s. "
            "Set POLICY_LENS_AI_PATH env var to override.",
            ai_dir,
        )
        return

    if ai_dir not in sys.path:
        sys.path.insert(0, ai_dir)
        logger.info("Added AI system to sys.path: %s", ai_dir)


def initialise_ai_system() -> None:
    """
    Called once during FastAPI startup.

    Imports and calls build_system() from the existing main.py without
    modifying it in any way.  The four returned objects are stored as
    module-level singletons.
    """
    global _orchestrator, _rag_pipeline, _pretty_printer, _ai_config, _is_ready

    _add_ai_to_path()

    # ── SSL fix for corporate/antivirus environments ──────────────────────────
    # Some networks intercept HTTPS with a self-signed cert which causes
    # HuggingFace model downloads to fail with SSL verification errors.
    # Setting these env vars disables SSL verification for the download only.
    import os as _os
    _os.environ.setdefault("CURL_CA_BUNDLE", "")
    _os.environ.setdefault("REQUESTS_CA_BUNDLE", "")
    _os.environ.setdefault("HF_HUB_DISABLE_SSL", "1")

    # Disable SSL verification in the underlying requests/urllib3 used by
    # huggingface_hub and sentence_transformers model downloads
    try:
        import ssl
        ssl._create_default_https_context = ssl._create_unverified_context
    except Exception:
        pass

    try:
        # Import build_system from the existing entry point — do NOT rewrite it
        from main import build_system  # noqa: PLC0415

        logger.info("Calling build_system() …")
        _orchestrator, _rag_pipeline, _pretty_printer, _ai_config = build_system()
        _is_ready = True
        logger.info("AI system initialised successfully.")
    except Exception as exc:
        logger.error("AI system failed to initialise: %s", exc, exc_info=True)
        _is_ready = False
        # Do not re-raise — let the server start so /health can report the error


def get_orchestrator():
    """Return the singleton OrchestratorAgent (raises if not ready)."""
    if not _is_ready or _orchestrator is None:
        raise RuntimeError("AI system is not initialised. Check startup logs.")
    return _orchestrator


def get_rag_pipeline():
    """Return the singleton RAGPipeline."""
    if not _is_ready or _rag_pipeline is None:
        raise RuntimeError("AI system is not initialised.")
    return _rag_pipeline


def get_ai_config() -> dict:
    """Return the config dict produced by build_system()."""
    if _ai_config is None:
        raise RuntimeError("AI system is not initialised.")
    return _ai_config


def is_ready() -> bool:
    return _is_ready
