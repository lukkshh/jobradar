"""Shared contract for independent employment source adapters."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True, slots=True)
class SourceListing:
    """Source-preserving fields emitted by any listing parser."""

    source: str
    source_id: str
    source_title: str
    url: str
    company: str | None = None
    location: str | None = None


class SourceAdapter(Protocol):
    """Parse caller-supplied listing content for one employment source."""

    name: str
    listing_url: str
    allowed_hosts: frozenset[str]
    robots_url: str | None
    live_enabled: bool
    user_agent: str | None
    live_transport: str | None

    def allows_live_url(self, url: str) -> bool:
        """Return whether a live URL is explicitly supported by the adapter."""
        ...

    def parse_listing(self, content: str) -> Sequence[SourceListing]:
        """Parse source content without performing network access."""
        ...
