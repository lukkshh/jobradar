"""SQLAlchemy engine and session helpers."""

import ssl
from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import URL, Engine, make_url
from sqlalchemy import create_engine as sqlalchemy_create_engine
from sqlalchemy.orm import Session, sessionmaker

from jobradar.config import DatabaseProvider, Settings


class DatabaseConfigurationError(RuntimeError):
    """Raised when the selected provider is not available in this phase."""


def create_engine(settings: Settings) -> Engine:
    """Create a SQLAlchemy engine for the explicitly configured provider.

    SQLite directories are created only when the database is opened. The
    PostgreSQL provider uses pg8000 with verified TLS and never falls back.
    """
    if settings.db_provider is DatabaseProvider.SQLITE:
        sqlite_path = settings.sqlite_path.resolve()
        sqlite_path.parent.mkdir(parents=True, exist_ok=True)
        database_url = URL.create(
            "sqlite+pysqlite",
            database=str(sqlite_path),
        )
        return sqlalchemy_create_engine(
            database_url,
            connect_args={"timeout": 30},
        )

    if settings.database_url is None:
        raise DatabaseConfigurationError(
            "DATABASE_URL is required for the PostgreSQL provider."
        )

    database_url = make_url(settings.database_url)
    ssl_mode_value = database_url.query.get("sslmode", "require")
    ssl_mode = (
        ssl_mode_value[-1]
        if isinstance(ssl_mode_value, tuple)
        else ssl_mode_value
    ).lower()
    if ssl_mode == "disable":
        raise DatabaseConfigurationError(
            "TLS cannot be disabled for PostgreSQL connections."
        )

    query = dict(database_url.query)
    query.pop("sslmode", None)
    query.pop("channel_binding", None)
    database_url = database_url.set(
        drivername="postgresql+pg8000",
        query=query,
    )
    return sqlalchemy_create_engine(
        database_url,
        connect_args={"ssl_context": ssl.create_default_context()},
        pool_size=5,
        max_overflow=5,
        pool_timeout=30,
        pool_pre_ping=True,
        pool_recycle=300,
    )


def create_session_factory(engine: Engine) -> sessionmaker[Session]:
    """Create a session factory bound to the supplied engine."""
    return sessionmaker(bind=engine, expire_on_commit=False)


@contextmanager
def session_scope(factory: sessionmaker[Session]) -> Iterator[Session]:
    """Yield a session and reliably commit or roll back its transaction."""
    session = factory()
    try:
        yield session
        session.commit()
    except BaseException:
        session.rollback()
        raise
    finally:
        session.close()
