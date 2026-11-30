"""Command-line interface for JobRadar."""

import argparse
import asyncio
import sys
from collections.abc import Sequence
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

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
        help="Import a local HTML file or fetch a public listing page.",
        description=(
            "Parse local HTML or make one direct request to a public source page. "
            "There are no retries or browser fallback after an HTTP error."
        ),
    )
    from jobradar.sources.registry import available_sources

    scrape_parser.add_argument(
        "--source", choices=(*available_sources(), "jobs-ge"), required=True
    )
    scrape_input = scrape_parser.add_mutually_exclusive_group()
    scrape_input.add_argument("--html-file", type=str)
    scrape_input.add_argument("--url", type=str)
    scrape_parser.add_argument(
        "--transport", choices=("http", "browser"), default="http"
    )
    scrape_parser.add_argument("--limit", type=_positive_integer)
    scrape_parser.add_argument("--headed", action="store_true")
    scrape_parser.add_argument("--category")
    scrape_parser.add_argument("--output", type=str)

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

    command_parsers.add_parser(
        "desktop",
        help="Open the optional local desktop vacancy browser.",
        description=(
            "Browse locally stored vacancies with the standard-library Tkinter UI."
        ),
    )
    api_parser = command_parsers.add_parser(
        "api",
        help="Serve the local read-only API for the optional web client.",
    )
    api_parser.add_argument("--port", type=_port_number, default=8765)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """Run the CLI and return a process exit code."""
    reconfigure_stdout = getattr(sys.stdout, "reconfigure", None)
    if callable(reconfigure_stdout):
        reconfigure_stdout(encoding="utf-8")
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
        if arguments.source in {"jobs-ge", "jobs_ge"}:
            return _run_jobs_ge_scrape(
                limit=arguments.limit or 10,
                headed=arguments.headed,
                category=arguments.category,
                output=arguments.output,
            )
        return _run_scrape_command(
            arguments.source,
            arguments.html_file,
            arguments.url,
            arguments.transport,
        )

    if arguments.command == "jobs":
        if arguments.jobs_command == "list":
            return _run_jobs_list(arguments)
        if arguments.jobs_command == "stats":
            return _run_jobs_stats()
        if arguments.jobs_command == "export":
            return _run_jobs_export(arguments)

    if arguments.command == "desktop":
        return _run_desktop_command()

    if arguments.command == "api":
        return _run_api_command(arguments.port)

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


def _run_desktop_command() -> int:
    try:
        from jobradar.ui.desktop import run_desktop

        run_desktop()
    except ConfigurationError as error:
        print(f"jobradar: desktop configuration error: {error}", file=sys.stderr)
        return 2
    except Exception as error:
        print(
            f"jobradar: desktop failed ({type(error).__name__}).",
            file=sys.stderr,
        )
        return 1
    return 0


async def _collect_jobs_ge(*, limit: int, headed: bool, category: str | None):
    """Navigate listing and vacancy details using standard Chromium."""
    from jobradar.sources.jobs_ge.scraper import (
        listing_page_url,
        parse_detail_page,
        parse_listing_page,
    )
    from jobradar.transport import PlaywrightTransport

    listing_page_url(1, category=category)
    vacancies = []
    seen_ids: set[str] = set()
    async with PlaywrightTransport(
        headless=not headed, timeout_seconds=30, min_interval_seconds=5
    ) as browser:
        robots_response = await browser.fetch("https://jobs.ge/robots.txt")
        if robots_response.status_code >= 400:
            raise RuntimeError(
                f"Could not verify robots.txt (HTTP {robots_response.status_code})."
            )
        user_agent = await browser.user_agent()
        robots = RobotFileParser("https://jobs.ge/robots.txt")
        robots.parse(robots_response.text.splitlines())
        if not robots.can_fetch(user_agent, "https://jobs.ge/ge/"):
            raise RuntimeError("Jobs.ge robots.txt disallows this browser.")
        crawl_delay = robots.crawl_delay(user_agent)
        required_delay = float(crawl_delay) if crawl_delay is not None else 5.0
        if required_delay > 5:
            raise RuntimeError(
                f"Jobs.ge robots.txt requires a {required_delay:g}-second delay; "
                "increase the configured browser interval before collecting."
            )
        for page_number in range(1, 100):
            url = listing_page_url(page_number, category=category)
            print(f"Loading listing page {page_number}: {url}")
            response = await browser.fetch(
                url, wait_for_selector='a[href*="view=jobs"]'
            )
            if urlsplit(response.final_url).hostname not in {
                "jobs.ge",
                "www.jobs.ge",
            }:
                raise RuntimeError(
                    f"Listing redirected outside Jobs.ge: {response.final_url}"
                )
            if response.status_code >= 400:
                raise RuntimeError(
                    "Listing navigation returned HTTP "
                    f"{response.status_code} at {response.final_url}"
                )
            page_vacancies = [
                vacancy
                for vacancy in parse_listing_page(response.text, response.final_url)
                if vacancy.external_id not in seen_ids
            ]
            if not page_vacancies:
                break
            for vacancy in page_vacancies:
                seen_ids.add(vacancy.external_id)
                detail = await browser.fetch(vacancy.vacancy_url)
                if urlsplit(detail.final_url).hostname not in {
                    "jobs.ge",
                    "www.jobs.ge",
                }:
                    raise RuntimeError(
                        f"Vacancy redirected outside Jobs.ge: {detail.final_url}"
                    )
                if detail.status_code >= 400:
                    print(
                        f"Navigation error for vacancy {vacancy.external_id}: "
                        f"HTTP {detail.status_code} at {detail.final_url}",
                        file=sys.stderr,
                    )
                    if detail.status_code in {401, 403, 410, 429, 451}:
                        raise RuntimeError(
                            f"Jobs.ge denied vacancy navigation with HTTP "
                            f"{detail.status_code}; stopping without retry."
                        )
                    vacancies.append(vacancy)
                else:
                    vacancies.append(
                        parse_detail_page(detail.text, vacancy, detail.final_url)
                    )
                print(
                    f"Extracted {len(vacancies)}/{limit}: {vacancy.title} "
                    f"(id={vacancy.external_id})"
                )
                if len(vacancies) >= limit:
                    return vacancies
    return vacancies


def _port_number(value: str) -> int:
    """Parse a TCP port in the valid user-space range."""
    try:
        port = int(value)
    except ValueError as error:
        raise argparse.ArgumentTypeError("must be an integer") from error
    if not 1 <= port <= 65535:
        raise argparse.ArgumentTypeError("must be between 1 and 65535")
    return port


def _run_api_command(port: int) -> int:
    try:
        from jobradar.api import run_local_api

        run_local_api(Settings.from_environment(), port)
    except (ConfigurationError, OSError) as error:
        print(f"jobradar: local API failed: {error}", file=sys.stderr)
        return 2
    return 0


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


def _run_scrape_command(
    source: str,
    html_file: str | None,
    url: str | None,
    transport: str,
) -> int:
    from pathlib import Path

    from jobradar.database.engine import session_scope
    from jobradar.services.collection import import_source_html

    try:
        if html_file is not None:
            html = Path(html_file).read_text(encoding="utf-8")
        else:
            from jobradar.sources.registry import get_source_adapter

            adapter = get_source_adapter(source)
            if not adapter.live_enabled:
                raise ValueError(f"Live collection is disabled for source {source!r}.")
            if (
                adapter.live_transport is not None
                and transport != adapter.live_transport
            ):
                raise ValueError(
                    f"Source {source!r} requires the {adapter.live_transport} "
                    "transport."
                )
            requested_url = url or adapter.listing_url
            parsed_url = urlsplit(requested_url)
            if (
                parsed_url.scheme != "https"
                or parsed_url.hostname not in adapter.allowed_hosts
                or not adapter.allows_live_url(requested_url)
            ):
                raise ValueError(
                    "URL is not an approved listing path for the selected source."
                )
            html = asyncio.run(
                _fetch_listing(
                    requested_url,
                    transport,
                    adapter.robots_url,
                    adapter.user_agent,
                )
            )
        engine, factory = _open_session()
        try:
            with session_scope(factory) as session:
                summary = import_source_html(session, source, html)
        finally:
            engine.dispose()
    except (ConfigurationError, OSError, UnicodeError) as error:
        print(f"jobradar: scrape failed: {error}", file=sys.stderr)
        return 2
    except Exception as error:
        from jobradar.transport.types import TransportError

        if isinstance(error, TransportError | ValueError):
            print(f"jobradar: scrape stopped: {error}", file=sys.stderr)
            return 1
        print(f"jobradar: scrape failed ({type(error).__name__}).", file=sys.stderr)
        return 1

    print(
        f"Parsed {summary.discovered} vacancies: "
        f"{summary.added} added, {summary.updated} updated."
    )
    if html_file is not None:
        print("No network request was made.")
    else:
        print(f"Fetched {url or 'the source default listing URL'} once.")
    return 0


async def _fetch_listing(
    url: str,
    transport: str,
    robots_url: str | None = None,
    user_agent: str | None = None,
) -> str:
    from jobradar.transport import HTTPXTransport, PlaywrightTransport
    from jobradar.transport.types import DEFAULT_USER_AGENT

    if transport == "http":
        effective_user_agent = user_agent or DEFAULT_USER_AGENT
        await _check_robots(url, robots_url, effective_user_agent)
        selected = HTTPXTransport(user_agent=effective_user_agent)
        async with selected as page_transport:
            response = await page_transport.fetch(url)
    elif transport == "browser":
        async with PlaywrightTransport() as page_transport:
            actual_user_agent = await page_transport.user_agent()
            await _check_robots(url, robots_url, actual_user_agent)
            response = await page_transport.fetch(url)
    else:
        raise ValueError(f"Unsupported transport: {transport!r}.")

    if response.status_code >= 400:
        response.raise_for_status()
    return response.text


async def _check_robots(url: str, robots_url: str | None, user_agent: str) -> None:
    if robots_url is None:
        return

    from jobradar.transport import HTTPXTransport

    async with HTTPXTransport(user_agent=user_agent) as robots_client:
        robots_response = await robots_client.fetch(robots_url)
    robots_response.raise_for_status()
    robots = RobotFileParser(robots_url)
    robots.parse(robots_response.text.splitlines())
    if not robots.can_fetch(user_agent, url):
        raise ValueError("Source robots.txt disallows this URL for JobRadar.")


def _run_jobs_ge_scrape(
    *, limit: int, headed: bool, category: str | None, output: str | None
) -> int:
    """Run the Jobs.ge scraper and write structured vacancy records."""
    import json
    from pathlib import Path

    from jobradar.sources.registry import get_source_adapter

    if not get_source_adapter("jobs_ge").live_enabled:
        print(
            "jobradar: Jobs.ge live collection is disabled until crawler "
            "authorization and robots guidance are established; local network "
            "inspection was blocked (WinError 10013).",
            file=sys.stderr,
        )
        return 1
    print(f"Starting Jobs.ge collection (limit={limit}).")
    if category:
        print(f"Category filter: {category}")
    try:
        vacancies = asyncio.run(
            _collect_jobs_ge(limit=limit, headed=headed, category=category)
        )
        records = [vacancy.model_dump(mode="json") for vacancy in vacancies]
        if output:
            Path(output).write_text(
                json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            print(f"Wrote {len(records)} vacancies to {output}.")
        else:
            print(json.dumps(records, ensure_ascii=False, indent=2))
        print(f"Jobs.ge collection finished: {len(records)} vacancy/vacancies.")
    except Exception as error:
        print(
            f"jobradar: Jobs.ge navigation/extraction failed "
            f"({type(error).__name__}): {error}",
            file=sys.stderr,
        )
        return 1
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
        print(f"jobradar: jobs list failed ({type(error).__name__}).", file=sys.stderr)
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
        print(f"jobradar: jobs stats failed ({type(error).__name__}).", file=sys.stderr)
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
