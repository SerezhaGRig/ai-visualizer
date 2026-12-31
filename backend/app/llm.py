"""Model-agnostic LangChain LLM factory.

Supports any tool-calling chat model supported by LangChain's `init_chat_model`
(e.g., `google_genai`, `openai`, `anthropic`, `ollama`, etc.).
"""

from __future__ import annotations

import os
from typing import Any

from langchain.chat_models import init_chat_model
from langchain_core.language_models.chat_models import BaseChatModel

_DEFAULT_MODELS: dict[str, str] = {
    "google_genai": "gemini-2.5-flash",
    "openai": "gpt-4o-mini",
    "anthropic": "claude-sonnet-4-20250514",
    "ollama": "llama3.2",
}


def resolve_provider() -> str:
    """Determine the LLM provider from env vars."""
    configured = os.getenv("LLM_PROVIDER", "").strip()
    if configured:
        return configured

    if os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"):
        return "google_genai"
    if os.getenv("OPENAI_API_KEY"):
        return "openai"
    if os.getenv("ANTHROPIC_API_KEY"):
        return "anthropic"
    return "google_genai"


def resolve_model(provider: str) -> str:
    """Determine the model name from env vars or provider defaults."""
    return (
        os.getenv("LLM_MODEL", "").strip()
        or os.getenv("GEMINI_MODEL", "").strip()
        or _DEFAULT_MODELS.get(provider, "gemini-2.5-flash")
    )


def create_llm() -> BaseChatModel:
    """Instantiate the configured LangChain chat model."""
    provider = resolve_provider()
    model = resolve_model(provider)
    temperature = float(os.getenv("LLM_TEMPERATURE", "0"))

    kwargs: dict[str, Any] = {
        "model": model,
        "model_provider": provider,
        "temperature": temperature,
    }

    if provider == "google_genai":
        api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if api_key:
            kwargs["google_api_key"] = api_key

    return init_chat_model(**kwargs)
