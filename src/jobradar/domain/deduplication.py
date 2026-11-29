"""Stable duplicate identity helpers for cross-source vacancy candidates."""

import hashlib
import json

from jobradar.domain.normalization import normalize_optional_text, title_key


def build_duplicate_key(
    title: str,
    company: str | None,
    location: str | None = None,
) -> str | None:
    """Build a cross-source key when title and employer are both available.

    Missing employer data returns None to avoid collapsing unrelated listings
    that happen to share a common title.
    """
    normalized_title = title_key(title)
    normalized_company = title_key(company or "")
    normalized_location = title_key(location or "")
    if not normalized_title or not normalized_company:
        return None

    identity = json.dumps(
        (normalized_title, normalized_company, normalized_location),
        ensure_ascii=False,
        separators=(",", ":"),
    )
    return hashlib.sha256(identity.encode("utf-8")).hexdigest()


def normalize_company(value: str | None) -> str | None:
    """Normalize optional employer text for persistence and display."""
    return normalize_optional_text(value)
