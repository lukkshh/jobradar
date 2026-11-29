"""Create the source-independent vacancies table."""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0001_create_vacancies"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create vacancy storage and source identity uniqueness."""
    op.create_table(
        "vacancies",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("source", sa.String(length=80), nullable=False),
        sa.Column("source_id", sa.String(length=160), nullable=False),
        sa.Column("source_title", sa.String(length=500), nullable=False),
        sa.Column("source_url", sa.String(length=2048), nullable=False),
        sa.Column(
            "discovered_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "last_seen_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("source", "source_id", name="uq_vacancies_source_id"),
    )
    op.create_index("ix_vacancies_source", "vacancies", ["source"], unique=False)


def downgrade() -> None:
    """Remove vacancy storage."""
    op.drop_index("ix_vacancies_source", table_name="vacancies")
    op.drop_table("vacancies")
