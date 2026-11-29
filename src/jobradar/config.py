"""Application configuration loaded from process environment variables."""

import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from enum import StrEnum
from pathlib import Path
from urllib.parse import urlsplit


class ConfigurationError(ValueError):
    """Raised when application configuration is invalid."""


class DatabaseProvider(StrEnum):
    """Supported persistence providers."""

    SQLITE = "sqlite"
    POSTGRESQL = "postgresql"


@dataclass(frozen=True, slots=True)
class Settings:
    """Validated settings for the current JobRadar process.

    The database URL is omitted from the generated representation so logging
    the settings object cannot disclose credentials.
    """

    db_provider: DatabaseProvider
    sqlite_path: Path
    database_url: str | None = field(default=None, repr=False)

    @classmethod
    def from_environment(
        cls, environ: Mapping[str, str] | None = None
    ) -> "Settings":
        """Build settings from environment variables without I/O.

        Args:
            environ: Optional mapping, useful for callers that provide a
                controlled environment. Defaults to the process environment.

        Raises:
            ConfigurationError: If a provider or its required values are
                missing or invalid.
        """
        values = os.environ if environ is None else environ
        provider_value = values.get("DB_PROVIDER", DatabaseProvider.SQLITE.value)
        provider_value = provider_value.strip().lower()
        if provider_value == "postgres":
            provider_value = DatabaseProvider.POSTGRESQL.value

        try:
            provider = DatabaseProvider(provider_value)
        except ValueError as error:
            raise ConfigurationError(
                "DB_PROVIDER must be 'sqlite' or 'postgresql'."
            ) from error

        sqlite_path_value = values.get("SQLITE_PATH", "./data/jobradar.db").strip()
        if not sqlite_path_value:
            raise ConfigurationError("SQLITE_PATH must not be empty.")

        database_url: str | None = None
        if provider is DatabaseProvider.POSTGRESQL:
            database_url = values.get("DATABASE_URL", "").strip()
            if not database_url:
                raise ConfigurationError(
                    "DATABASE_URL is required when DB_PROVIDER is 'postgresql'."
                )
            _validate_postgresql_url(database_url)

        return cls(
            db_provider=provider,
            sqlite_path=Path(sqlite_path_value).expanduser(),
            database_url=database_url,
        )

    @property
    def has_database_url(self) -> bool:
        """Return whether this configuration uses a PostgreSQL URL."""
        return self.database_url is not None


def _validate_postgresql_url(database_url: str) -> None:
    """Validate URL shape without connecting or including secrets in errors."""
    if any(character.isspace() for character in database_url):
        raise ConfigurationError("DATABASE_URL must not contain whitespace.")

    try:
        parsed_url = urlsplit(database_url)
        port = parsed_url.port
    except ValueError as error:
        raise ConfigurationError("DATABASE_URL is malformed.") from error

    supported_schemes = {
        "postgres",
        "postgresql",
        "postgresql+pg8000",
        "postgresql+psycopg",
    }
    if parsed_url.scheme not in supported_schemes or not parsed_url.hostname:
        raise ConfigurationError(
            "DATABASE_URL must be a PostgreSQL URL with a hostname."
        )
    if port is not None and not 1 <= port <= 65535:
        raise ConfigurationError("DATABASE_URL contains an invalid port.")
