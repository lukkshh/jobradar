"""Shared transports for source adapters."""

from jobradar.transport.httpx import HTTPXTransport
from jobradar.transport.playwright import PlaywrightTransport
from jobradar.transport.types import (
    DEFAULT_USER_AGENT,
    PageResponse,
    RequestFailedError,
    ResponseStatusError,
    TransportError,
)

__all__ = [
    "DEFAULT_USER_AGENT",
    "HTTPXTransport",
    "PageResponse",
    "PlaywrightTransport",
    "RequestFailedError",
    "ResponseStatusError",
    "TransportError",
]
