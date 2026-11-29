"""Source-independent database models."""

from datetime import datetime

from sqlalchemy import JSON, DateTime, String, UniqueConstraint, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Base class for SQLAlchemy models and Alembic metadata."""


class Vacancy(Base):
    """A source listing retained with its original source identity and title."""

    __tablename__ = "vacancies"
    __table_args__ = (
        UniqueConstraint("source", "source_id", name="uq_vacancies_source_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    source: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    source_id: Mapped[str] = mapped_column(String(160), nullable=False)
    source_title: Mapped[str] = mapped_column(String(500), nullable=False)
    source_url: Mapped[str] = mapped_column(String(2048), nullable=False)
    normalized_title: Mapped[str | None] = mapped_column(String(500))
    normalized_title_key: Mapped[str | None] = mapped_column(String(500), index=True)
    company: Mapped[str | None] = mapped_column(String(300))
    location: Mapped[str | None] = mapped_column(String(300))
    category: Mapped[str | None] = mapped_column(String(40), index=True)
    it_specialty: Mapped[str | None] = mapped_column(String(60), index=True)
    technologies: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list
    )
    duplicate_key: Mapped[str | None] = mapped_column(String(64), index=True)
    discovered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.current_timestamp()
    )
