"""HTTPX-based asynchronous page transport."""

from types import TracebackType

import httpx

from jobradar.transport.types import (
    DEFAULT_USER_AGENT,
    PageResponse,
    RequestFailedError,
)


class HTTPXTransport:
    """Fetch pages over HTTP with explicit timeouts and connection limits.

    Use this as an async context manager so the underlying HTTPX client is
    always closed. This transport does not implement retries or source-specific
    rate limits; those belong to a future collection service.
    """

    def __init__(
        self,
        *,
        timeout_seconds: float = 20.0,
        max_connections: int = 5,
        user_agent: str = DEFAULT_USER_AGENT,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        if timeout_seconds <= 0:
            raise ValueError("timeout_seconds must be greater than zero.")
        if max_connections < 1:
            raise ValueError("max_connections must be at least one.")
        self._timeout_seconds = timeout_seconds
        self._max_connections = max_connections
        self._user_agent = user_agent
        self._transport = transport
        self._client: httpx.AsyncClient | None = None

    async def __aenter__(self) -> "HTTPXTransport":
        """Open the HTTP client for this transport's lifetime."""
        limits = httpx.Limits(
            max_connections=self._max_connections,
            max_keepalive_connections=self._max_connections,
        )
        self._client = httpx.AsyncClient(
            timeout=httpx.Timeout(self._timeout_seconds),
            limits=limits,
            follow_redirects=True,
            headers={"User-Agent": self._user_agent},
            transport=self._transport,
        )
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        """Close the HTTP client, including when the caller is cancelled."""
        client, self._client = self._client, None
        if client is not None:
            await client.aclose()

    async def fetch(self, url: str) -> PageResponse:
        """Fetch a URL and return its status, headers, body, and decoded text."""
        if self._client is None:
            raise RuntimeError("Use HTTPXTransport inside an 'async with' block.")

        try:
            response = await self._client.get(url)
        except (httpx.RequestError, httpx.InvalidURL) as error:
            error_type = type(error).__name__
            message = (
                "HTTP request failed for the requested origin "
                f"({error_type})."
            )
            raise RequestFailedError(message) from None

        return PageResponse(
            requested_url=url,
            final_url=str(response.url),
            status_code=response.status_code,
            headers=dict(response.headers),
            body=response.content,
            text=response.text,
        )
