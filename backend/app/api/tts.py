"""
TTS proxy endpoint.

GET /api/tts?text=<url-encoded text>&lang=ta

Fetches audio from Google Translate TTS server-side (no browser CORS
restrictions) and streams the MP3 bytes back to the client.

Why a proxy?
  Browsers block direct fetch() calls to translate.google.com due to CORS
  headers. The FastAPI backend has no such restriction.

Rate limiting:
  Google allows normal conversational usage. We cap text at 200 chars per
  request on the backend to stay within Google's silent limit.
"""

import logging
import urllib.parse

import httpx
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

logger = logging.getLogger("policylens.tts")

router = APIRouter(prefix="/api", tags=["tts"])

# Google Translate TTS endpoint
_GTTS_BASE = "https://translate.google.com/translate_tts"

# Headers that mimic a real browser request — required or Google returns 403
_BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Referer": "https://translate.google.com/",
    "Accept": "audio/webm,audio/ogg,audio/wav,audio/*;q=0.9,*/*;q=0.5",
}

_MAX_TEXT_LEN = 200  # Google silently truncates above ~200 chars


@router.get("/tts")
async def tts_proxy(
    text: str = Query(..., description="Text to synthesise"),
    lang: str = Query("ta", description="BCP-47 language tag, e.g. ta or en"),
) -> Response:
    """
    Proxy Google Translate TTS to avoid browser CORS restrictions.
    Returns audio/mpeg (MP3) bytes.
    """
    # Sanitise
    text = text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="text must not be empty")
    if len(text) > _MAX_TEXT_LEN:
        text = text[:_MAX_TEXT_LEN]

    params = {
        "ie":      "UTF-8",
        "q":       text,
        "tl":      lang,
        "total":   "1",
        "idx":     "0",
        "textlen": str(len(text)),
        "client":  "tw-ob",
    }

    url = f"{_GTTS_BASE}?{urllib.parse.urlencode(params)}"
    logger.info("TTS proxy: lang=%s len=%d", lang, len(text))

    try:
        async with httpx.AsyncClient(
            follow_redirects=True,
            timeout=15.0,
        ) as client:
            resp = await client.get(url, headers=_BROWSER_HEADERS)

        if resp.status_code != 200:
            logger.warning("Google TTS returned %d", resp.status_code)
            raise HTTPException(
                status_code=502,
                detail=f"Google TTS returned HTTP {resp.status_code}",
            )

        return Response(
            content=resp.content,
            media_type="audio/mpeg",
            headers={
                # Allow the browser to cache the audio for 10 min
                "Cache-Control": "public, max-age=600",
            },
        )

    except httpx.TimeoutException:
        logger.error("Google TTS request timed out")
        raise HTTPException(status_code=504, detail="Google TTS request timed out")
    except httpx.RequestError as exc:
        logger.error("Google TTS network error: %s", exc)
        raise HTTPException(status_code=502, detail=f"Network error: {exc}")
