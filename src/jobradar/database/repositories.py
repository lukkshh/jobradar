"""Database queries used by source-independent vacancy workflows."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from jobradar.database.models import Vacancy


def find_duplicate_candidates(session: Session, duplicate_key: str) -> list[Vacancy]:
    """Find existing listings with the same conservative cross-source key."""
    statement = (
        select(Vacancy)
        .where(Vacancy.duplicate_key == duplicate_key)
        .order_by(Vacancy.discovered_at, Vacancy.id)
    )
    return list(session.scalars(statement))
