"""Offline source collection workflows."""

from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from jobradar.database.models import Vacancy
from jobradar.domain.classification import classify_vacancy
from jobradar.domain.deduplication import build_duplicate_key
from jobradar.domain.normalization import normalize_title, title_key
from jobradar.sources.registry import get_source_adapter


@dataclass(frozen=True, slots=True)
class ImportSummary:
    """Counts from one offline HTML import operation."""

    discovered: int
    added: int
    updated: int


def import_source_html(session: Session, source: str, html: str) -> ImportSummary:
    """Import a source listing from caller-provided HTML only."""
    adapter = get_source_adapter(source)
    items = adapter.parse_listing(html)
    added = 0
    updated = 0
    now = datetime.now(UTC)

    for item in items:
        classification = classify_vacancy(item.source_title)
        duplicate_key = build_duplicate_key(
            item.source_title, company=item.company, location=item.location
        )
        statement = select(Vacancy).where(
            Vacancy.source == item.source,
            Vacancy.source_id == item.source_id,
        )
        vacancy = session.scalar(statement)
        if vacancy is None:
            vacancy = Vacancy(
                source=item.source,
                source_id=item.source_id,
                source_title=item.source_title,
                source_url=item.url,
                discovered_at=now,
                last_seen_at=now,
            )
            session.add(vacancy)
            added += 1
        else:
            vacancy.source_title = item.source_title
            vacancy.source_url = item.url
            vacancy.last_seen_at = now
            updated += 1

        vacancy.normalized_title = normalize_title(item.source_title)
        vacancy.normalized_title_key = title_key(item.source_title)
        vacancy.company = item.company
        vacancy.location = item.location
        vacancy.category = classification.category.value
        vacancy.it_specialty = (
            classification.it_specialty.value
            if classification.it_specialty is not None
            else None
        )
        vacancy.technologies = list(classification.technologies)
        vacancy.duplicate_key = duplicate_key

    return ImportSummary(discovered=len(items), added=added, updated=updated)
