"""Shared types for page transports."""

from collections.abc import Mapping
from dataclasses import dataclass, field
from types import MappingProxyType
from urllib.parse import urlsplit

DEFAULT_USER_AGENT = "JobRadar/0.1.0"


class TransportError(RuntimeError):
    """Base error for page transport failures."""


class RequestFailedError(TransportError):
    """Raised when a transport cannot retrieve a page."""


class ResponseStatusError(TransportError):
    """Raised when a caller rejects an HTTP error response."""

    def __init__(self, status_code: int, url: str) -> None:
        self.status_code = status_code
        self.url = safe_url(url)
        message = f"HTTP response returned status {status_code} from {self.url}."
        super().__init__(message)


@dataclass(frozen=True, slots=True)
class PageResponse:
    """Transport-neutral response containing the fetched page."""

    requested_url: str = field(repr=False)
    final_url: str = field(repr=False)
    status_code: int
    headers: Mapping[str, str] = field(repr=False)
    body: bytes = field(repr=False)
    text: str = field(repr=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "headers", MappingProxyType(dict(self.headers)))

    def raise_for_status(self) -> None:
        """Raise for 4xx and 5xx responses, leaving status handling to callers."""
        if self.status_code >= 400:
            raise ResponseStatusError(self.status_code, self.final_url)


def safe_url(url: str) -> str:
    """Return only a URL's origin so errors cannot leak credentials or tokens."""
    try:
        parsed_url = urlsplit(url)
        hostname = parsed_url.hostname
        port = parsed_url.port
    except ValueError:
        return "<invalid-url>"

    if not parsed_url.scheme or not hostname:
        return "<invalid-url>"

    if ":" in hostname:
        hostname = f"[{hostname}]"
    if port is not None:
        hostname = f"{hostname}:{port}"
    return f"{parsed_url.scheme}://{hostname}"
