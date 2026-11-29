"""Vacancy listing and statistics queries."""

from collections import Counter
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from jobradar.database.models import Vacancy


@dataclass(frozen=True, slots=True)
class VacancyFilters:
    """Optional filters shared by CLI listing and export commands."""

    query: str | None = None
    source: str | None = None
    category: str | None = None
    it_specialty: str | None = None
    location: str | None = None
    technology: str | None = None
    limit: int | None = None


def list_vacancies(session: Session, filters: VacancyFilters) -> list[Vacancy]:
    """Return matching vacancies in newest-first order."""
    statement = select(Vacancy).order_by(
        Vacancy.discovered_at.desc(), Vacancy.id.desc()
    )
    if filters.source:
        statement = statement.where(Vacancy.source == filters.source)
    if filters.category:
        statement = statement.where(Vacancy.category == filters.category)
    if filters.it_specialty:
        statement = statement.where(Vacancy.it_specialty == filters.it_specialty)
    vacancies = list(session.scalars(statement))
    if filters.location:
        location = filters.location.casefold()
        vacancies = [
            vacancy
            for vacancy in vacancies
            if location in (vacancy.location or "").casefold()
        ]
    if filters.query:
        query = filters.query.casefold()
        vacancies = [
            vacancy
            for vacancy in vacancies
            if query
            in " ".join(
                filter(
                    None,
                    (
                        vacancy.source_title,
                        vacancy.normalized_title,
                        vacancy.company,
                        vacancy.location,
                    ),
                )
            ).casefold()
        ]
    if filters.technology:
        technology = filters.technology.casefold()
        vacancies = [
            vacancy
            for vacancy in vacancies
            if any(item.casefold() == technology for item in vacancy.technologies)
        ]
    if filters.limit is not None:
        vacancies = vacancies[: filters.limit]
    return vacancies


def vacancy_statistics(session: Session) -> tuple[int, Counter[str], Counter[str]]:
    """Return total count and category/source distributions."""
    vacancies = list(session.scalars(select(Vacancy)))
    categories = Counter(vacancy.category or "unknown" for vacancy in vacancies)
    sources = Counter(vacancy.source for vacancy in vacancies)
    return len(vacancies), categories, sources
