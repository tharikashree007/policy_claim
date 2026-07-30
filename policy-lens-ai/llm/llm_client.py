import os
import time
import logging
import urllib3

# ── SSL bypass for corporate/antivirus environments ───────────────────────────
# langchain_groq uses httpx under the hood. We patch httpx.Client and
# httpx.AsyncClient to skip SSL verification before importing ChatGroq.
os.environ["CURL_CA_BUNDLE"] = ""
os.environ["REQUESTS_CA_BUNDLE"] = ""
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

try:
    import ssl
    ssl._create_default_https_context = ssl._create_unverified_context
except Exception:
    pass

# Patch httpx so ALL httpx clients (used by groq/langchain_groq) skip SSL
try:
    import httpx

    _orig_client_init = httpx.Client.__init__
    def _patched_client_init(self, *args, **kwargs):
        kwargs["verify"] = False
        _orig_client_init(self, *args, **kwargs)
    httpx.Client.__init__ = _patched_client_init

    _orig_async_init = httpx.AsyncClient.__init__
    def _patched_async_init(self, *args, **kwargs):
        kwargs["verify"] = False
        _orig_async_init(self, *args, **kwargs)
    httpx.AsyncClient.__init__ = _patched_async_init

except Exception:
    pass

# Also patch requests (used by some langchain internals)
try:
    import requests as _req
    _orig_req = _req.Session.request
    def _no_ssl_req(self, method, url, **kw):
        kw["verify"] = False
        return _orig_req(self, method, url, **kw)
    _req.Session.request = _no_ssl_req
except Exception:
    pass

from langchain_groq import ChatGroq
from langchain_core.messages import BaseMessage

logger = logging.getLogger(__name__)


class LLMClient:
    """
    Single interface to the Groq LLM API with retry logic.
    Uses langchain_groq (httpx-based) with SSL verification disabled
    for corporate network compatibility.
    """

    _SAFE_ERROR_MESSAGE = (
        "The AI service is temporarily unavailable. Please try again shortly."
    )
    _RATE_LIMIT_MESSAGE = (
        "You've reached the daily AI usage limit. "
        "Please wait a few minutes and try again, or come back tomorrow. "
        "(Groq free tier: tokens per day limit reached)"
    )

    def __init__(self):
        """Instantiate ChatGroq with an httpx client that skips SSL verification."""
        http_client = httpx.Client(verify=False)
        async_http_client = httpx.AsyncClient(verify=False)

        self.llm = ChatGroq(
            api_key=os.environ["GROQ_API_KEY"],
            model=os.environ.get("LLM_MODEL", "llama-3.3-70b-versatile"),
            temperature=float(os.environ.get("LLM_TEMPERATURE", "0.1")),
            max_tokens=int(os.environ.get("LLM_MAX_TOKENS", "1024")),
            http_client=http_client,
            http_async_client=async_http_client,
        )

    @staticmethod
    def _is_rate_limit(e: Exception) -> bool:
        """Return True if the exception is a 429 / rate-limit error."""
        status_code = getattr(e, "status_code", None)
        if status_code == 429:
            return True
        msg = str(e).lower()
        return "rate limit" in msg or "429" in msg or "tokens per day" in msg or "tpd" in msg

    def invoke(self, messages: list) -> str:
        """
        Send messages to Groq and return the response text.

        Retry strategy:
          - Attempt 1: on any error, wait and retry
            • Rate-limit (429): wait 30s (daily TPD resets slowly)
            • Other errors:     wait 1s
          - Attempt 2: on failure, return a safe human-readable message
            • Rate-limit: tell user the daily limit is reached
            • Other:      generic unavailable message
        """
        for attempt in range(1, 3):
            try:
                response = self.llm.invoke(messages)
                return response.content

            except Exception as e:
                status_code = getattr(e, "status_code", "unknown")
                is_rate = self._is_rate_limit(e)
                logger.error(
                    "LLM API error on attempt %d: HTTP %s — %s: %s",
                    attempt,
                    status_code,
                    type(e).__name__,
                    str(e)[:300],
                )
                if attempt == 1:
                    wait = 5 if is_rate else 1
                    logger.info("Waiting %ds before retry …", wait)
                    time.sleep(wait)
                else:
                    logger.error("LLM API error on attempt 2: giving up.")
                    if is_rate:
                        return self._RATE_LIMIT_MESSAGE
                    return self._SAFE_ERROR_MESSAGE
