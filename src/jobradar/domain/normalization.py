"""Unicode-safe vacancy text normalization without transliteration."""

import unicodedata


def normalize_title(value: str) -> str:
    """Normalize Unicode and whitespace while preserving source capitalization."""
    normalized = unicodedata.normalize("NFC", value)
    return " ".join(normalized.split())


def title_key(value: str) -> str:
    """Create a case-insensitive title key while retaining Georgian text."""
    normalized = unicodedata.normalize("NFC", value).casefold()
    key_characters = (
        character
        if unicodedata.category(character)[0] in {"L", "M", "N"}
        else " "
        for character in normalized
    )
    return " ".join("".join(key_characters).split())


def normalize_optional_text(value: str | None) -> str | None:
    """Normalize optional source text and return None when it is empty."""
    if value is None:
        return None
    normalized = normalize_title(value)
    return normalized or None
