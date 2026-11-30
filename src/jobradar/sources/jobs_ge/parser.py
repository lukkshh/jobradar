"""Offline parsing helpers for Jobs.ge vacancy listing links."""

from dataclasses import dataclass
from urllib.parse import parse_qs, urljoin, urlsplit

from bs4 import BeautifulSoup, Tag

JOBS_GE_BASE_URL = "https://jobs.ge/"


@dataclass(frozen=True, slots=True)
class JobsGeListingItem:
    """A vacancy link parsed from a Jobs.ge listing document."""

    source_id: str
    source_title: str
    url: str
    company: str | None = None


def parse_listing(
    html: str, *, base_url: str = JOBS_GE_BASE_URL
) -> list[JobsGeListingItem]:
    """Parse vacancy anchors from supplied HTML without performing network I/O.

    The current public listing exposes vacancy links with an ``id`` query
    parameter and ``view=jobs``. This parser intentionally retains the anchor's
    displayed text verbatim as ``source_title``; it does not infer employer,
    dates, or a cleaned title from neighboring layout content.
    """
    soup = BeautifulSoup(html, "html.parser")
    results: list[JobsGeListingItem] = []
    seen_ids: set[str] = set()

    for anchor in soup.find_all("a", href=True):
        href = anchor.get("href")
        if not isinstance(href, str):
            continue

        url = urljoin(base_url, href)
        parsed_url = urlsplit(url)
        if parsed_url.hostname not in {"jobs.ge", "www.jobs.ge"}:
            continue

        query = parse_qs(parsed_url.query)
        source_ids = query.get("id", [])
        if query.get("view") != ["jobs"] or len(source_ids) != 1:
            continue

        source_id = source_ids[0].strip()
        source_title = anchor.get_text(" ", strip=True)
        if not source_id or not source_title or source_id in seen_ids:
            continue

        row = anchor.find_parent("tr")
        company_anchor = next(
            (
                candidate
                for candidate in row.find_all("a", href=True)
                if candidate is not anchor
                and candidate.get_text(" ", strip=True)
                and parse_qs(urlsplit(str(candidate["href"])).query).get("view")
                != ["jobs"]
            ),
            None,
        ) if isinstance(row, Tag) else None
        company = (
            company_anchor.get_text(" ", strip=True) if company_anchor else None
        )

        seen_ids.add(source_id)
        results.append(
            JobsGeListingItem(
                source_id=source_id,
                source_title=source_title,
                url=url,
                company=company or None,
            )
        )

    return results
