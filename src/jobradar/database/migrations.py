"""Run Alembic migrations for the configured local database."""

from pathlib import Path

from alembic.config import Config
from sqlalchemy import text

from alembic import command
from jobradar.config import DatabaseProvider, Settings
from jobradar.database.engine import DatabaseConfigurationError, create_engine


def check_database(settings: Settings) -> None:
    """Open the selected database and execute a lightweight health query."""
    engine = create_engine(settings)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    finally:
        engine.dispose()


def upgrade_database(settings: Settings) -> None:
    """Upgrade the selected database to the latest Alembic revision."""
    if settings.db_provider is DatabaseProvider.POSTGRESQL:
        database_url = settings.database_url
        if database_url is not None and "-pooler." in database_url.partition("@")[2]:
            raise DatabaseConfigurationError(
                "Neon migrations require a direct, non-pooled connection URL."
            )

    engine = create_engine(settings)
    config_path = Path(__file__).resolve().parents[3] / "alembic.ini"
    alembic_config = Config(str(config_path))
    try:
        with engine.connect() as connection:
            alembic_config.attributes["connection"] = connection
            command.upgrade(alembic_config, "head")
    finally:
        engine.dispose()
