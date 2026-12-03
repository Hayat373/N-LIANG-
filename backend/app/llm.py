"""Thin wrapper around the Claude API.

Every caller must handle `None` (AI unavailable) by using its rule-based
fallback, so the demo still works with no API key or no internet.
"""
import base64
import logging
import os
from typing import TypeVar

import anthropic
from pydantic import BaseModel

from .config import AI_MODE, CLAUDE_MODEL

log = logging.getLogger("nuliang.llm")
T = TypeVar("T", bound=BaseModel)

_client: anthropic.Anthropic | None = None


def ai_enabled() -> bool:
    if AI_MODE == "offline":
        return False
    return bool(os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN"))


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        # Short timeout: a survivor should never wait minutes. On timeout we fall back.
        _client = anthropic.Anthropic(timeout=60.0, max_retries=1)
    return _client


def image_block(data: bytes, media_type: str) -> dict:
    return {
        "type": "image",
        "source": {
            "type": "base64",
            "media_type": media_type,
            "data": base64.standard_b64encode(data).decode("utf-8"),
        },
    }


def structured(
    *,
    system: str,
    messages: list[dict],
    schema: type[T],
    effort: str = "low",
    max_tokens: int = 8000,
) -> T | None:
    """Call Claude and get back a validated Pydantic object, or None on any failure."""
    if not ai_enabled():
        return None
    try:
        response = _get_client().beta.messages.parse(
            model=CLAUDE_MODEL,
            max_tokens=max_tokens,
            system=system,
            messages=messages,
            output_format=schema,
            output_config={"effort": effort},
            # On a safety decline, the API re-runs the request on a fallback model.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError:
        log.error("Claude API key is invalid - using offline fallback")
        return None
    except anthropic.RateLimitError:
        log.warning("Claude rate limited - using offline fallback")
        return None
    except anthropic.APIStatusError as e:
        log.warning("Claude API error %s: %s - using offline fallback", e.status_code, e.message)
        return None
    except anthropic.APIConnectionError:
        log.warning("Cannot reach Claude API - using offline fallback")
        return None
    except Exception:  # validation errors etc. must never break the survivor's flow
        log.exception("Unexpected Claude failure - using offline fallback")
        return None

    if response.stop_reason in ("refusal", "max_tokens"):
        log.warning("Claude stopped with %s - using offline fallback", response.stop_reason)
        return None
    return response.parsed_output
