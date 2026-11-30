"""Parser for findjobs.ge's documented public crawler JSON feed."""

import json
from collections.abc import Mapping, Sequence
from urllib.parse import urlsplit

from jobradar.sources.base import SourceListing


class FindJobsGeAdapter:
    """Parse one page from findjobs.ge's public vacancy crawl endpoint."""

    name = "findjobs_ge"
    listing_url = "https://findjobs.ge/crawl/vacancies/en/1.json"
    allowed_hosts = frozenset({"findjobs.ge", "www.findjobs.ge"})
    robots_url: str | None = "https://findjobs.ge/robots.txt"
    live_enabled: bool = True
    user_agent: str | None = "JobRadar/0.1.0"
    live_transport: str | None = "http"

    def allows_live_url(self, url: str) -> bool:
        """Allow only the first public crawler page, not full-board paging."""
        try:
            parsed_url = urlsplit(url)
            port = parsed_url.port
        except ValueError:
            return False
        return (
            parsed_url.scheme == "https"
            and parsed_url.hostname in self.allowed_hosts
            and port in {None, 443}
            and parsed_url.username is None
            and parsed_url.password is None
            and parsed_url.path == "/crawl/vacancies/en/1.json"
            and not parsed_url.query
        )

    def parse_listing(self, content: str) -> Sequence[SourceListing]:
        """Parse the documented JSON response without performing network I/O."""
        try:
            payload = json.loads(content)
        except json.JSONDecodeError as error:
            raise ValueError("findjobs.ge returned invalid JSON.") from error

        if not isinstance(payload, dict) or payload.get("board") != "vacancies":
            raise ValueError("findjobs.ge payload is not a vacancy page.")
        if payload.get("page") != 1:
            raise ValueError("findjobs.ge adapter only accepts crawler page 1.")
        jobs = payload.get("jobs")
        if not isinstance(jobs, list):
            raise ValueError("findjobs.ge vacancy page has no jobs list.")
        if len(jobs) > 200:
            raise ValueError("findjobs.ge crawler page exceeds 200 vacancies.")

        listings: list[SourceListing] = []
        seen_ids: set[str] = set()
        for job in jobs:
            if not isinstance(job, Mapping):
                continue
            source_id = _string_field(job, "ref")
            title = _string_field(job, "title")
            url = _vacancy_url(job.get("url"))
            if source_id is None or title is None or url is None:
                continue
            if source_id in seen_ids:
                continue
            seen_ids.add(source_id)
            listings.append(
                SourceListing(
                    source=self.name,
                    source_id=source_id,
                    source_title=title,
                    url=url,
                    company=_optional_string(job.get("company")),
                    location=_optional_string(job.get("city")),
                )
            )

        return listings


def _string_field(job: Mapping[str, object], key: str) -> str | None:
    value = job.get(key)
    if not isinstance(value, str):
        return None
    stripped = value.strip()
    return stripped or None


def _optional_string(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    stripped = value.strip()
    return stripped or None


def _vacancy_url(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    try:
        parsed_url = urlsplit(value)
    except ValueError:
        return None
    try:
        port = parsed_url.port
    except ValueError:
        return None
    if (
        parsed_url.scheme != "https"
        or parsed_url.hostname not in {"findjobs.ge", "www.findjobs.ge"}
        or port not in {None, 443}
        or parsed_url.username is not None
        or parsed_url.password is not None
    ):
        return None
    return value
