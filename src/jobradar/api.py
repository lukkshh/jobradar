"""Loopback-only, read-only JSON API for the optional web client."""

import json
from collections.abc import Mapping
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from jobradar.config import Settings
from jobradar.database.engine import (
    create_engine,
    create_session_factory,
    session_scope,
)
from jobradar.database.models import Vacancy
from jobradar.services.jobs import VacancyFilters, list_vacancies
from jobradar.sources.registry import get_source_adapter

MAX_PAGE_SIZE = 200
DEFAULT_PAGE_SIZE = 50


def parse_api_filters(query_string: str) -> VacancyFilters:
    """Parse bounded query parameters for the read-only vacancy endpoint."""
    query = parse_qs(query_string, max_num_fields=10)
    text = _parameter(query, "q")
    source = _parameter(query, "source")
    location = _parameter(query, "location")
    raw_limit = _parameter(query, "limit")

    if text is not None and len(text) > 200:
        raise ValueError("q must be 200 characters or fewer.")
    if source is not None and len(source) > 80:
        raise ValueError("source must be 80 characters or fewer.")
    if location is not None and len(location) > 100:
        raise ValueError("location must be 100 characters or fewer.")
    try:
        limit = DEFAULT_PAGE_SIZE if raw_limit is None else int(raw_limit)
    except ValueError as error:
        raise ValueError("limit must be an integer.") from error
    if not 1 <= limit <= MAX_PAGE_SIZE:
        raise ValueError(f"limit must be between 1 and {MAX_PAGE_SIZE}.")

    return VacancyFilters(
        query=text,
        source=source,
        location=location,
        limit=limit,
    )


def vacancy_payload(vacancy: Vacancy) -> dict[str, object]:
    """Serialize only fields needed by the local vacancy browser."""
    return {
        "id": vacancy.id,
        "source": vacancy.source,
        "source_id": vacancy.source_id,
        "source_title": vacancy.source_title,
        "source_url": _safe_source_url(vacancy.source, vacancy.source_url),
        "company": vacancy.company,
        "location": vacancy.location,
        "category": vacancy.category,
        "it_specialty": vacancy.it_specialty,
        "technologies": vacancy.technologies,
        "discovered_at": _isoformat(vacancy.discovered_at),
    }


def _safe_source_url(source: str, url: str) -> str | None:
    try:
        adapter = get_source_adapter(source)
        parsed_url = urlsplit(url)
        port = parsed_url.port
    except (ValueError, KeyError):
        return None
    if (
        parsed_url.scheme != "https"
        or parsed_url.hostname not in adapter.allowed_hosts
        or port not in {None, 443}
        or parsed_url.username is not None
        or parsed_url.password is not None
    ):
        return None
    return url


def _isoformat(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def _parameter(
    query: Mapping[str, list[str]],
    key: str,
) -> str | None:
    values = query.get(key)
    if not values:
        return None
    value = values[0].strip()
    return value or None


def make_local_server(
    settings: Settings,
    port: int = 8765,
) -> ThreadingHTTPServer:
    """Create the read-only API bound only to the local loopback interface."""

    class RequestHandler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            parsed_request = urlsplit(self.path)
            if parsed_request.path == "/health":
                self._respond(200, {"status": "ok"})
                return
            if parsed_request.path != "/api/jobs":
                self._respond(404, {"error": "not found"})
                return
            try:
                filters = parse_api_filters(parsed_request.query)
                engine = create_engine(settings)
                try:
                    with session_scope(
                        create_session_factory(engine)
                    ) as session:
                        vacancies = list_vacancies(session, filters)
                        jobs = [vacancy_payload(item) for item in vacancies]
                finally:
                    engine.dispose()
            except ValueError as error:
                self._respond(400, {"error": str(error)})
                return
            except Exception:
                self._respond(500, {"error": "database query failed"})
                return
            self._respond(200, {"count": len(jobs), "jobs": jobs})

        def do_POST(self) -> None:
            self._respond(405, {"error": "method not allowed"})

        def log_message(self, format: str, *args: object) -> None:
            """Avoid logging private search terms to the local console."""

        def _respond(self, status: int, payload: dict[str, object]) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    return ThreadingHTTPServer(("127.0.0.1", port), RequestHandler)


def run_local_api(settings: Settings, port: int = 8765) -> None:
    """Serve the read-only API on loopback until interrupted."""
    server = make_local_server(settings, port)
    try:
        print(f"JobRadar API listening at http://127.0.0.1:{port}")
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
