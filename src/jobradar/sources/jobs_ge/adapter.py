"""Jobs.ge adapter implementing the shared source contract."""

from collections.abc import Sequence
from urllib.parse import urlsplit

from jobradar.sources.base import SourceListing
from jobradar.sources.jobs_ge.parser import parse_listing


class JobsGeAdapter:
    """Adapt Jobs.ge's offline parser to the source-independent interface."""

    name = "jobs_ge"
    listing_url = "https://jobs.ge/en/"
    allowed_hosts = frozenset({"jobs.ge", "www.jobs.ge"})
    robots_url: str | None = None
    live_enabled: bool = False
    user_agent: str | None = None
    live_transport: str | None = "browser"

    def parse_listing(self, content: str) -> Sequence[SourceListing]:
        """Convert source-specific parsed items to shared listing records."""
        return [
            SourceListing(
                source=self.name,
                source_id=item.source_id,
                source_title=item.source_title,
                url=item.url,
            )
            for item in parse_listing(content)
        ]

    def allows_live_url(self, url: str) -> bool:
        """Allow only the public English listing path for future approval."""
        try:
            parsed_url = urlsplit(url)
        except ValueError:
            return False
        return (
            parsed_url.scheme == "https"
            and parsed_url.hostname in self.allowed_hosts
            and parsed_url.path == "/en/"
            and not parsed_url.query
        )
