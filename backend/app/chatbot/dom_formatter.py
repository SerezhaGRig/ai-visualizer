"""Compact DOM formatter and element label extractor for LLM consumption."""

from __future__ import annotations

import json
import re
from typing import Any


def format_dom_state(raw: Any) -> str:
    """Convert a list of DOM items or JSON string into compact Markdown lines."""
    if not raw:
        return ""

    items: Any = raw
    if isinstance(raw, str):
        trimmed = raw.strip()
        if not trimmed.startswith("[") and not trimmed.startswith("{"):
            return trimmed
        try:
            items = json.loads(trimmed)
        except json.JSONDecodeError:
            return trimmed

    if isinstance(items, dict):
        # Unwrap MCP content or nested elements list if passed
        if "elements" in items and isinstance(items["elements"], list):
            items = items["elements"]
        else:
            return json.dumps(items)

    if not isinstance(items, list) or len(items) == 0:
        return items if isinstance(items, str) else ""

    lines: list[str] = []
    for item in items:
        if not isinstance(item, dict):
            continue

        if item.get("tag") == "action" or item.get("agent_action"):
            cat = f" ({item['category']})" if item.get("category") else ""
            lines.append(
                f'- [action="{item.get("agent_action")}"]{cat}: "{item.get("text") or ""}"'
            )
            continue

        selector = item.get("selector") or (
            f'[data-ai-id="{item["id"]}"]' if item.get("id") else ""
        )
        tag = item.get("tag") or "el"
        role = item.get("role")
        tag_part = f'<{tag} role="{role}">' if role else f"<{tag}>"
        clean_text = re.sub(r"\s+", " ", str(item.get("text") or "")).strip()
        text_part = f' "{clean_text}"' if clean_text else ""
        agent_id_part = (
            f" (agent-id: {item['agent_id']})" if item.get("agent_id") else ""
        )

        lines.append(f"- {selector} {tag_part}{text_part}{agent_id_part}".strip())

    return "\n".join(lines)


def find_element_label(selector: str | None, dom_text: str | None) -> str | None:
    """Look up a human-readable label for a `[data-ai-id="..."]` selector in formatted DOM text."""
    if not selector or not dom_text:
        return None
    escaped = re.escape(selector)
    pattern = re.compile(rf'^-\s*{escaped}\s*(?:<[^>]+>)?\s*"([^"]+)"', re.MULTILINE)
    match = pattern.search(dom_text)
    if match:
        return re.sub(r"\s*\(visually hidden\)\s*$", "", match.group(1)).strip()
    return None
