"""Audio transcription service supporting POST /api/transcribe."""

from __future__ import annotations

import base64
import logging
import os
from typing import Any

import httpx

logger = logging.getLogger(__name__)

_TRANSCRIBE_PROMPT = (
    "Transcribe the following audio exactly as spoken. "
    "Return only the transcription, with no extra conversational text."
)


class TranscriptionService:
    """Transcribes audio buffers to text via configured voice/multimodal API."""

    @staticmethod
    async def transcribe_audio(
        audio_bytes: bytes,
        mime_type: str = "audio/webm",
    ) -> dict[str, str]:
        # Support OpenAI Whisper when configured, otherwise use Google multimodal endpoint
        voice_provider = os.getenv("VOICE_PROVIDER", "").strip().lower()
        if not voice_provider:
            if os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"):
                voice_provider = "google_genai"
            elif os.getenv("OPENAI_API_KEY"):
                voice_provider = "openai"
            else:
                voice_provider = "google_genai"

        if voice_provider == "openai":
            return await TranscriptionService._transcribe_openai(audio_bytes, mime_type)
        return await TranscriptionService._transcribe_google(audio_bytes, mime_type)

    @staticmethod
    async def _transcribe_google(
        audio_bytes: bytes, mime_type: str
    ) -> dict[str, str]:
        api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        voice_model = (
            os.getenv("VOICE_MODEL", "").strip()
            or os.getenv("GEMINI_VOICE_MODEL", "").strip()
            or os.getenv("LLM_MODEL", "").strip()
            or os.getenv("GEMINI_MODEL", "").strip()
            or "gemini-2.5-flash"
        )
        if not api_key:
            raise RuntimeError("Missing API key for voice transcription.")

        audio_b64 = base64.b64encode(audio_bytes).decode("ascii")
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{voice_model}:generateContent?key={api_key}"
        )
        payload: dict[str, Any] = {
            "contents": [
                {
                    "parts": [
                        {"text": _TRANSCRIBE_PROMPT},
                        {"inlineData": {"mimeType": mime_type, "data": audio_b64}},
                    ]
                }
            ]
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, json=payload)

        if resp.status_code >= 400:
            logger.error(
                "[TranscriptionService] Voice API error (%d): %s",
                resp.status_code,
                resp.text,
            )
            raise RuntimeError(
                f"Transcription API responded with status {resp.status_code}"
            )

        data = resp.json()
        candidates = data.get("candidates") or []
        transcribed = ""
        if candidates:
            parts = (candidates[0].get("content") or {}).get("parts") or []
            for part in parts:
                audio_tx = (part.get("audioTranscription") or {}).get("text")
                if audio_tx:
                    transcribed += str(audio_tx)
                elif part.get("text"):
                    transcribed += str(part["text"])

        return {"text": transcribed.strip()}

    @staticmethod
    async def _transcribe_openai(
        audio_bytes: bytes, mime_type: str
    ) -> dict[str, str]:
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("Missing OPENAI_API_KEY for voice transcription.")
        model = os.getenv("VOICE_MODEL", "").strip() or "whisper-1"

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {api_key}"},
                files={"file": ("audio.webm", audio_bytes, mime_type)},
                data={"model": model},
            )
        if resp.status_code >= 400:
            raise RuntimeError(
                f"OpenAI transcription API responded with status {resp.status_code}"
            )
        return {"text": str(resp.json().get("text", "")).strip()}
