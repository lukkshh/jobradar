"""Command-line interface for JobRadar."""

import argparse
import sys
from collections.abc import Sequence

from dotenv import load_dotenv

from jobradar import __version__
from jobradar.config import ConfigurationError, DatabaseProvider, Settings


def build_parser() -> argparse.ArgumentParser:
    """Create the argument parser for the supported CLI commands."""
    parser = argparse.ArgumentParser(
        prog="jobradar",
        description="Collect and organize Georgian job vacancies.",
    )
    parser.add_argument(
        "--version",
        action="version",
        version=f"%(prog)s {__version__}",
    )

    command_parsers = parser.add_subparsers(dest="command")
    config_parser = command_parsers.add_parser(
        "config",
        help="Inspect application configuration.",
        description="Validate or safely display application configuration.",
    )
    config_commands = config_parser.add_subparsers(dest="config_command", required=True)
    config_commands.add_parser(
        "check",
        help="Validate environment configuration without connecting to a database.",
    )
    config_commands.add_parser(
        "show",
        help="Display non-secret configuration values.",
    )

    database_parser = command_parsers.add_parser(
        "db",
        help="Inspect or migrate the configured database.",
    )
    database_commands = database_parser.add_subparsers(
        dest="database_command", required=True
    )
    database_commands.add_parser("check", help="Check database connectivity.")
    database_commands.add_parser("upgrade", help="Apply database migrations.")

    scrape_parser = command_parsers.add_parser(
        "scrape",
        help="Import a local listing HTML file using a source parser.",
        description=(
            "Parse a local HTML file. This command performs no live network requests."
        ),
    )
    scrape_parser.add_argument("--source", choices=("jobs_ge",), required=True)
    scrape_parser.add_argument("--html-file", type=str, required=True)

    jobs_parser = command_parsers.add_parser("jobs", help="Query stored vacancies.")
    jobs_commands = jobs_parser.add_subparsers(dest="jobs_command", required=True)
    list_parser = jobs_commands.add_parser("list", help="List matching vacancies.")
    _add_job_filters(list_parser, include_limit=True)
    jobs_commands.add_parser("stats", help="Show vacancy counts by source/category.")
    export_parser = jobs_commands.add_parser(
        "export", help="Export matching vacancies."
    )
    _add_job_filters(export_parser)
    export_parser.add_argument("--format", choices=("csv", "json"), required=True)
    export_parser.add_argument("--output", type=str, required=True)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """Run the CLI and return a process exit code."""
    load_dotenv()
    parser = build_parser()
    arguments = parser.parse_args(argv)

    if arguments.command is None:
        parser.print_help()
        return 0

    if arguments.command == "config":
        return _run_config_command(arguments.config_command)

    if arguments.command == "db":
        return _run_database_command(arguments.database_command)

    if arguments.command == "scrape":
        return _run_scrape_command(arguments.source, arguments.html_file)

    if arguments.command == "jobs":
        if arguments.jobs_command == "list":
            return _run_jobs_list(arguments)
        if arguments.jobs_command == "stats":
            return _run_jobs_stats()
        if arguments.jobs_command == "export":
            return _run_jobs_export(arguments)

    parser.error("unknown command")


def _run_config_command(command: str) -> int:
    try:
        settings = Settings.from_environment()
    except ConfigurationError as error:
        print(f"jobradar: configuration error: {error}", file=sys.stderr)
        return 2

    if command == "check":
        print(f"Configuration is valid: DB_PROVIDER={settings.db_provider.value}.")
        print("No database connection was attempted.")
        return 0

    if command == "show":
        _print_safe_settings(settings)
        return 0

    raise AssertionError(f"Unhandled config command: {command}")


def _print_safe_settings(settings: Settings) -> None:
    print(f"DB_PROVIDER={settings.db_provider.value}")
    if settings.db_provider is DatabaseProvider.SQLITE:
        print(f"SQLITE_PATH={settings.sqlite_path}")
        print("DATABASE_URL=<not used for SQLite>")
    else:
        print("DATABASE_URL=<configured; value hidden>")


def _run_database_command(command: str) -> int:
    from jobradar.database.engine import DatabaseConfigurationError
    from jobradar.database.migrations import check_database, upgrade_database

    try:
        settings = Settings.from_environment()
        if command == "check":
            check_database(settings)
            print("Database connection is healthy.")
            return 0
        if command == "upgrade":
            upgrade_database(settings)
            print("Database migrations are up to date.")
            return 0
    except (ConfigurationError, DatabaseConfigurationError) as error:
        print(f"jobradar: database configuration error: {error}", file=sys.stderr)
        return 2
    except Exception as error:
        print(
            f"jobradar: database operation failed ({type(error).__name__}).",
            file=sys.stderr,
        )
        return 1

    raise AssertionError(f"Unhandled database command: {command}")


def _add_job_filters(
    parser: argparse.ArgumentParser, *, include_limit: bool = False
) -> None:
    parser.add_argument("--query", help="Search title, employer, and location text.")
    parser.add_argument("--source", help="Filter by source identifier.")
    parser.add_argument("--category", help="Filter by broad category.")
    parser.add_argument("--it-specialty", help="Filter by IT role family.")
    parser.add_argument("--location", help="Filter by location substring.")
    parser.add_argument("--technology", help="Filter by detected technology.")
    if include_limit:
        parser.add_argument(
            "--limit", type=_positive_integer, help="Limit displayed rows."
        )


def _positive_integer(value: str) -> int:
    """Parse a positive integer CLI argument."""
    try:
        parsed_value = int(value)
    except ValueError as error:
        raise argparse.ArgumentTypeError("must be an integer") from error
    if parsed_value < 1:
        raise argparse.ArgumentTypeError("must be greater than zero")
    return parsed_value


def _filters_from_arguments(arguments: argparse.Namespace):
    from jobradar.services.jobs import VacancyFilters

    return VacancyFilters(
        query=arguments.query,
        source=arguments.source,
        category=arguments.category,
        it_specialty=arguments.it_specialty,
        location=arguments.location,
        technology=arguments.technology,
        limit=getattr(arguments, "limit", None),
    )


def _open_session():
    settings = Settings.from_environment()
    from jobradar.database.engine import create_engine, create_session_factory

    engine = create_engine(settings)
    return engine, create_session_factory(engine)


def _run_scrape_command(source: str, html_file: str) -> int:
    from pathlib import Path

    from jobradar.database.engine import session_scope
    from jobradar.services.collection import import_jobs_ge_html

    if source != "jobs_ge":
        raise AssertionError(f"Unhandled source: {source}")
    try:
        html = Path(html_file).read_text(encoding="utf-8")
        engine, factory = _open_session()
        try:
            with session_scope(factory) as session:
                summary = import_jobs_ge_html(session, html)
        finally:
            engine.dispose()
    except (ConfigurationError, OSError, UnicodeError) as error:
        print(f"jobradar: scrape failed: {error}", file=sys.stderr)
        return 2
    except Exception as error:
        print(
            f"jobradar: scrape failed ({type(error).__name__}).", file=sys.stderr
        )
        return 1

    print(
        f"Parsed {summary.discovered} vacancies: "
        f"{summary.added} added, {summary.updated} updated."
    )
    print("No network request was made.")
    return 0


def _run_jobs_list(arguments: argparse.Namespace) -> int:
    from jobradar.database.engine import session_scope
    from jobradar.services.jobs import list_vacancies

    try:
        engine, factory = _open_session()
        try:
            with session_scope(factory) as session:
                vacancies = list_vacancies(session, _filters_from_arguments(arguments))
        finally:
            engine.dispose()
    except (ConfigurationError, OSError) as error:
        print(f"jobradar: jobs list failed: {error}", file=sys.stderr)
        return 2
    except Exception as error:
        print(
            f"jobradar: jobs list failed ({type(error).__name__}).", file=sys.stderr
        )
        return 1

    for vacancy in vacancies:
        print(
            f"[{vacancy.source}] {vacancy.source_title} | "
            f"{vacancy.company or 'employer unknown'} | "
            f"{vacancy.location or 'location unknown'} | "
            f"{vacancy.category or 'unclassified'} | {vacancy.source_url}"
        )
    print(f"{len(vacancies)} vacancy/vacancies.")
    return 0


def _run_jobs_stats() -> int:
    from jobradar.database.engine import session_scope
    from jobradar.services.jobs import vacancy_statistics

    try:
        engine, factory = _open_session()
        try:
            with session_scope(factory) as session:
                total, categories, sources = vacancy_statistics(session)
        finally:
            engine.dispose()
    except (ConfigurationError, OSError) as error:
        print(f"jobradar: jobs stats failed: {error}", file=sys.stderr)
        return 2
    except Exception as error:
        print(
            f"jobradar: jobs stats failed ({type(error).__name__}).", file=sys.stderr
        )
        return 1

    print(f"Total: {total}")
    for source, count in sorted(sources.items()):
        print(f"Source {source}: {count}")
    for category, count in sorted(categories.items()):
        print(f"Category {category}: {count}")
    return 0


def _run_jobs_export(arguments: argparse.Namespace) -> int:
    from pathlib import Path

    from jobradar.database.engine import session_scope
    from jobradar.services.export import export_vacancies
    from jobradar.services.jobs import list_vacancies

    try:
        engine, factory = _open_session()
        try:
            with session_scope(factory) as session:
                vacancies = list_vacancies(session, _filters_from_arguments(arguments))
        finally:
            engine.dispose()
        count = export_vacancies(vacancies, Path(arguments.output), arguments.format)
    except (ConfigurationError, OSError, ValueError) as error:
        print(f"jobradar: export failed: {error}", file=sys.stderr)
        return 2
    except Exception as error:
        print(f"jobradar: export failed ({type(error).__name__}).", file=sys.stderr)
        return 1

    print(f"Exported {count} vacancies to {arguments.output}.")
    return 0
