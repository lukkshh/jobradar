"""SQLAlchemy engine and session helpers."""

from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import URL, Engine
from sqlalchemy import create_engine as sqlalchemy_create_engine
from sqlalchemy.orm import Session, sessionmaker

from jobradar.config import DatabaseProvider, Settings


class DatabaseConfigurationError(RuntimeError):
    """Raised when the selected provider is not available in this phase."""


def create_engine(settings: Settings) -> Engine:
    """Create a SQLAlchemy engine for the explicitly configured provider.

    SQLite directories are created only when the database is opened. PostgreSQL
    is rejected until its provider phase rather than falling back to SQLite.
    """
    if settings.db_provider is not DatabaseProvider.SQLITE:
        raise DatabaseConfigurationError(
            "PostgreSQL database support is scheduled for a later phase."
        )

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
