"""Add normalized, classified, and duplicate candidate fields."""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002_add_normalized_vacancy_fields"
down_revision: str | None = "0001_create_vacancies"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add optional derived fields while preserving all source data."""
    op.add_column("vacancies", sa.Column("normalized_title", sa.String(500)))
    op.add_column("vacancies", sa.Column("normalized_title_key", sa.String(500)))
    op.add_column("vacancies", sa.Column("company", sa.String(300)))
    op.add_column("vacancies", sa.Column("location", sa.String(300)))
    op.add_column("vacancies", sa.Column("category", sa.String(40)))
    op.add_column("vacancies", sa.Column("it_specialty", sa.String(60)))
    op.add_column(
        "vacancies",
        sa.Column(
            "technologies",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("'[]'"),
        ),
    )
    op.add_column("vacancies", sa.Column("duplicate_key", sa.String(64)))
    op.create_index(
        "ix_vacancies_normalized_title_key",
        "vacancies",
        ["normalized_title_key"],
    )
    op.create_index("ix_vacancies_category", "vacancies", ["category"])
    op.create_index("ix_vacancies_it_specialty", "vacancies", ["it_specialty"])
    op.create_index("ix_vacancies_duplicate_key", "vacancies", ["duplicate_key"])


def downgrade() -> None:
    """Remove derived fields and their indexes."""
    op.drop_index("ix_vacancies_duplicate_key", table_name="vacancies")
    op.drop_index("ix_vacancies_it_specialty", table_name="vacancies")
    op.drop_index("ix_vacancies_category", table_name="vacancies")
    op.drop_index("ix_vacancies_normalized_title_key", table_name="vacancies")
    op.drop_column("vacancies", "duplicate_key")
    op.drop_column("vacancies", "technologies")
    op.drop_column("vacancies", "it_specialty")
    op.drop_column("vacancies", "category")
    op.drop_column("vacancies", "location")
    op.drop_column("vacancies", "company")
    op.drop_column("vacancies", "normalized_title_key")
    op.drop_column("vacancies", "normalized_title")
