"""Focused offline coverage for configuration, domain logic, and collection."""

import asyncio
import json
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import httpx
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from jobradar.api import _safe_source_url, make_local_server, parse_api_filters
from jobradar.cli import build_parser
from jobradar.config import ConfigurationError, DatabaseProvider, Settings
from jobradar.database.engine import DatabaseConfigurationError
from jobradar.database.engine import create_engine as create_database_engine
from jobradar.database.migrations import check_database, upgrade_database
from jobradar.database.models import Base, Vacancy
from jobradar.domain.classification import JobCategory, classify_vacancy
from jobradar.domain.deduplication import build_duplicate_key
from jobradar.domain.normalization import normalize_title, title_key
from jobradar.services.collection import import_source_html
from jobradar.services.export import export_vacancies
from jobradar.services.jobs import (
    VacancyFilters,
    list_vacancies,
    vacancy_statistics,
)
from jobradar.sources.findjobs_ge.adapter import FindJobsGeAdapter
from jobradar.sources.jobs_ge.adapter import JobsGeAdapter
from jobradar.sources.registry import available_sources
from jobradar.transport import (
    DEFAULT_USER_AGENT,
    HTTPXTransport,
    PlaywrightTransport,
    RequestFailedError,
    ResponseStatusError,
)
from jobradar.ui.desktop import ALL_SOURCES, filters_from_controls


def test_settings_require_database_url_for_postgresql() -> None:
    with pytest.raises(ConfigurationError, match="DATABASE_URL is required"):
        Settings.from_environment({"DB_PROVIDER": "postgresql"})


def test_sqlite_is_the_default_provider() -> None:
    settings = Settings.from_environment({})

    assert settings.db_provider is DatabaseProvider.SQLITE
    assert settings.sqlite_path.as_posix() == "data/jobradar.db"


def test_postgresql_configuration_is_redacted_and_requires_tls() -> None:
    settings = Settings.from_environment(
        {
            "DB_PROVIDER": "postgresql",
            "DATABASE_URL": "postgresql://user:secret@example.test/jobs",
        }
    )

    assert "secret" not in repr(settings)
    engine = None
    try:
        engine = create_database_engine(settings)
        assert engine.url.drivername == "postgresql+pg8000"
    finally:
        if engine is not None:
            engine.dispose()

    insecure = Settings.from_environment(
        {
            "DB_PROVIDER": "postgresql",
            "DATABASE_URL": (
                "postgresql://user:secret@example.test/jobs?sslmode=disable"
            ),
        }
    )
    with pytest.raises(DatabaseConfigurationError, match="TLS cannot be disabled"):
        create_database_engine(insecure)


def test_sqlite_migrations_upgrade_and_health_check(tmp_path) -> None:
    settings = Settings.from_environment(
        {"SQLITE_PATH": str(tmp_path / "migration-check.db")}
    )

    upgrade_database(settings)
    check_database(settings)


def test_normalization_preserves_georgian_and_collapses_whitespace() -> None:
    source_title = "  დეველოპერი\t Python  "

    assert normalize_title(source_title) == "დეველოპერი Python"
    assert title_key(source_title) == "დეველოპერი python"


def test_classification_and_duplicate_key_are_deterministic() -> None:
    classification = classify_vacancy("Python Developer")

    assert classification.category is JobCategory.IT
    assert "Python" in classification.technologies
    assert build_duplicate_key("Developer", "Acme") == build_duplicate_key(
        "developer", " acme "
    )
    assert build_duplicate_key("Developer", None) is None


def test_jobs_ge_adapter_is_registered_and_parses_listing() -> None:
    html = (
        '<a href="/?id=123&view=jobs">Python Developer</a>'
        '<a href="/?id=123&view=jobs">Duplicate</a>'
        '<a href="/?id=456&view=other">Ignored</a>'
    )

    assert available_sources() == ("findjobs_ge", "jobs_ge")
    summary_html = html
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    try:
        with Session(engine) as session:
            first = import_source_html(session, "jobs_ge", summary_html)
            session.commit()
            second = import_source_html(session, "jobs_ge", summary_html)
            session.commit()
            stored = list(session.scalars(select(Vacancy)))
    finally:
        engine.dispose()

    assert (first.discovered, first.added, first.updated) == (1, 1, 0)
    assert (second.discovered, second.added, second.updated) == (1, 0, 1)
    assert len(stored) == 1
    assert stored[0].source_title == "Python Developer"


def test_query_statistics_and_exports_work_for_imported_vacancies(tmp_path) -> None:
    html = (
        '<a href="/?id=100&view=jobs">Python Developer</a>'
        '<a href="/?id=101&view=jobs">Sales Manager</a>'
    )
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    try:
        with Session(engine) as session:
            import_source_html(session, "jobs_ge", html)
            session.commit()
            matches = list_vacancies(
                session,
                VacancyFilters(query="python", technology="Python", limit=5),
            )
            total, categories, sources = vacancy_statistics(session)
            json_count = export_vacancies(matches, tmp_path / "jobs.json", "json")
            csv_count = export_vacancies(matches, tmp_path / "jobs.csv", "csv")
    finally:
        engine.dispose()

    assert len(matches) == 1
    assert total == 2
    assert categories["it"] == 1
    assert sources["jobs_ge"] == 2
    assert json_count == csv_count == 1
    assert "Python Developer" in (tmp_path / "jobs.json").read_text(encoding="utf-8")
    assert "Python Developer" in (tmp_path / "jobs.csv").read_text(encoding="utf-8-sig")


def test_findjobs_adapter_parses_safe_vacancy_json() -> None:
    payload = {
        "board": "vacancies",
        "page": 1,
        "jobs": [
            {
                "ref": "abc123",
                "title": "Python Developer",
                "url": "https://findjobs.ge/en/vacancy/abc123-python-developer",
                "company": "Example LLC",
                "city": "Tbilisi",
            },
            {
                "ref": "abc123",
                "title": "Duplicate",
                "url": "https://findjobs.ge/en/vacancy/abc123-duplicate",
            },
            {
                "ref": "unsafe",
                "title": "Off-site link",
                "url": "https://example.test/job",
            },
        ],
    }

    listings = FindJobsGeAdapter().parse_listing(json.dumps(payload))

    assert len(listings) == 1
    assert listings[0].source == "findjobs_ge"
    assert listings[0].source_title == "Python Developer"
    assert listings[0].company == "Example LLC"
    assert listings[0].location == "Tbilisi"


def test_findjobs_adapter_rejects_unexpected_payload() -> None:
    with pytest.raises(ValueError, match="not a vacancy page"):
        FindJobsGeAdapter().parse_listing('{"board":"candidates","jobs":[]}')


def test_findjobs_live_url_is_limited_to_documented_first_page() -> None:
    adapter = FindJobsGeAdapter()

    assert adapter.allows_live_url(adapter.listing_url)
    assert not adapter.allows_live_url("https://findjobs.ge/crawl/vacancies/en/2.json")
    assert not adapter.allows_live_url("https://findjobs.ge/crawl/stats.json")


def test_findjobs_scrape_cli_uses_source_default_url() -> None:
    arguments = build_parser().parse_args(["scrape", "--source", "findjobs_ge"])

    assert arguments.url is None
    assert arguments.html_file is None


def test_desktop_search_controls_build_existing_vacancy_filters() -> None:
    source_filters = filters_from_controls("  python  ", "findjobs_ge")
    all_source_filters = filters_from_controls("", ALL_SOURCES)

    assert source_filters == VacancyFilters(
        query="python",
        source="findjobs_ge",
        limit=500,
    )
    assert all_source_filters == VacancyFilters(limit=500)


def test_api_filters_are_bounded() -> None:
    filters = parse_api_filters("q=python&source=findjobs_ge&limit=20")

    assert filters == VacancyFilters(
        query="python",
        source="findjobs_ge",
        limit=20,
    )
    with pytest.raises(ValueError, match="between 1 and 200"):
        parse_api_filters("limit=201")
    with pytest.raises(ValueError, match="200 characters"):
        parse_api_filters("q=" + "x" * 201)


def test_api_only_returns_registered_https_source_urls() -> None:
    assert (
        _safe_source_url("findjobs_ge", "https://findjobs.ge/en/vacancy/abc123")
        == "https://findjobs.ge/en/vacancy/abc123"
    )
    assert _safe_source_url("findjobs_ge", "https://example.com/job") is None
    assert _safe_source_url("findjobs_ge", "http://findjobs.ge/job") is None


def test_local_api_reads_jobs_and_rejects_mutations(tmp_path) -> None:
    settings = Settings.from_environment(
        {"SQLITE_PATH": str(tmp_path / "api-check.db")}
    )
    upgrade_database(settings)
    engine = create_database_engine(settings)
    try:
        with Session(engine) as session:
            session.add(
                Vacancy(
                    source="findjobs_ge",
                    source_id="abc123",
                    source_title="Python Developer",
                    source_url="https://findjobs.ge/en/vacancy/abc123-python",
                    normalized_title="Python Developer",
                    normalized_title_key="python developer",
                    company="Example LLC",
                    location="Tbilisi",
                    category="it",
                    technologies=["Python"],
                )
            )
            session.commit()
    finally:
        engine.dispose()

    server = make_local_server(settings, port=0)
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    api_url = f"http://127.0.0.1:{server.server_address[1]}"
    try:
        with urlopen(f"{api_url}/api/jobs?q=python", timeout=5) as response:
            payload = json.loads(response.read().decode("utf-8"))
            assert response.headers["Cache-Control"] == "no-store"
        assert payload["count"] == 1
        assert payload["jobs"][0]["source_title"] == "Python Developer"
        assert payload["jobs"][0]["source_url"] == (
            "https://findjobs.ge/en/vacancy/abc123-python"
        )
        assert "database_url" not in payload["jobs"][0]

        request = Request(f"{api_url}/api/jobs", method="POST")
        with pytest.raises(HTTPError) as error:
            urlopen(request, timeout=5)
        assert error.value.code == 405
    finally:
        server.shutdown()
        server.server_close()
        worker.join(timeout=5)


def test_jobs_ge_live_collection_uses_browser_and_current_robots_policy() -> None:
    adapter = JobsGeAdapter()

    assert adapter.live_enabled is True
    assert adapter.live_transport == "browser"
    assert adapter.robots_url == "https://jobs.ge/robots.txt"
    assert adapter.allows_live_url(adapter.listing_url)
    assert FindJobsGeAdapter().live_transport == "http"


def test_http_transport_sends_product_user_agent_and_keeps_error_status() -> None:
    seen_user_agents: list[str | None] = []

    async def handler(request: httpx.Request) -> httpx.Response:
        seen_user_agents.append(request.headers.get("user-agent"))
        return httpx.Response(200, text="listing")

    async def fetch() -> str:
        async with HTTPXTransport(transport=httpx.MockTransport(handler)) as client:
            response = await client.fetch("https://example.test/jobs")
            return response.text

    assert asyncio.run(fetch()) == "listing"
    assert seen_user_agents == [DEFAULT_USER_AGENT]
    assert "@" not in DEFAULT_USER_AGENT


def test_http_transport_does_not_retry_a_gone_response() -> None:
    request_count = 0

    async def handler(request: httpx.Request) -> httpx.Response:
        nonlocal request_count
        request_count += 1
        return httpx.Response(410, request=request)

    async def fetch() -> None:
        async with HTTPXTransport(transport=httpx.MockTransport(handler)) as client:
            response = await client.fetch("https://example.test/jobs")
            response.raise_for_status()

    with pytest.raises(ResponseStatusError, match="status 410"):
        asyncio.run(fetch())
    assert request_count == 1


@contextmanager
def _local_browser_fixture_server(
    slow_request_started: threading.Event | None = None,
) -> Iterator[str]:
    class FixtureHandler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if self.path == "/slow":
                if slow_request_started is not None:
                    slow_request_started.set()
                time.sleep(0.5)
            body = b"<!doctype html><html><body><h1>Fixture Vacancy</h1></body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            try:
                self.wfile.write(body)
            except BrokenPipeError:
                pass

        def log_message(self, format: str, *args: object) -> None:
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), FixtureHandler)
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        yield f"http://127.0.0.1:{server.server_address[1]}"
    finally:
        server.shutdown()
        server.server_close()
        worker.join(timeout=5)


def test_playwright_chromium_fetches_local_fixture_and_rate_limits() -> None:
    with _local_browser_fixture_server() as base_url:

        async def fetch_fixture() -> tuple[str, float, str]:
            async with PlaywrightTransport(
                timeout_seconds=5,
                min_interval_seconds=0.1,
            ) as browser:
                started_at = asyncio.get_running_loop().time()
                first = await browser.fetch(f"{base_url}/jobs")
                second = await browser.fetch(f"{base_url}/jobs")
                elapsed = asyncio.get_running_loop().time() - started_at
                return first.text + second.text, elapsed, await browser.user_agent()

        content, elapsed, user_agent = asyncio.run(fetch_fixture())

    assert content.count("Fixture Vacancy") == 2
    assert elapsed >= 0.09
    assert "Chrome/" in user_agent


def test_playwright_transport_can_launch_headed_chromium(monkeypatch) -> None:
    launch_modes: list[bool] = []

    class FixtureContext:
        async def close(self) -> None:
            pass

    class FixtureBrowser:
        async def new_context(self) -> FixtureContext:
            return FixtureContext()

        async def close(self) -> None:
            pass

    class FixtureChromium:
        async def launch(self, *, headless: bool) -> FixtureBrowser:
            launch_modes.append(headless)
            return FixtureBrowser()

    class FixturePlaywright:
        chromium = FixtureChromium()

        async def __aenter__(self) -> "FixturePlaywright":
            return self

        async def __aexit__(self, *args: object) -> None:
            pass

    monkeypatch.setattr(
        "jobradar.transport.playwright.async_playwright",
        lambda: FixturePlaywright(),
    )

    async def open_headed_browser() -> None:
        async with PlaywrightTransport(headless=False, min_interval_seconds=0):
            pass

    asyncio.run(open_headed_browser())

    assert launch_modes == [False]


def test_playwright_cancellation_closes_page_and_allows_reuse() -> None:
    slow_request_started = threading.Event()
    with _local_browser_fixture_server(slow_request_started) as base_url:

        async def cancel_navigation() -> str:
            async with PlaywrightTransport(
                timeout_seconds=5,
                min_interval_seconds=0,
            ) as browser:
                navigation = asyncio.create_task(browser.fetch(f"{base_url}/slow"))
                reached_server = await asyncio.to_thread(
                    slow_request_started.wait,
                    3,
                )
                assert reached_server
                navigation.cancel()
                with pytest.raises(asyncio.CancelledError):
                    await navigation
                return (await browser.fetch(f"{base_url}/jobs")).text

        content = asyncio.run(cancel_navigation())

    assert "Fixture Vacancy" in content


def test_playwright_navigation_timeout_is_reported() -> None:
    with _local_browser_fixture_server() as base_url:

        async def fetch_slow_page() -> None:
            async with PlaywrightTransport(
                timeout_seconds=0.1,
                min_interval_seconds=0,
            ) as browser:
                await browser.fetch(f"{base_url}/slow")

        with pytest.raises(RequestFailedError, match="Browser navigation failed"):
            asyncio.run(fetch_slow_page())
