"""Playwright-based asynchronous browser page transport."""

import re
from contextlib import AsyncExitStack
from types import TracebackType
from typing import Literal

from playwright.async_api import (
    Browser,
    BrowserContext,
    Playwright,
    async_playwright,
)
from playwright.async_api import Error as PlaywrightError

from jobradar.transport.types import PageResponse, RequestFailedError

BrowserName = Literal["chromium", "firefox", "webkit"]


class PlaywrightTransport:
    """Render pages in a browser context with deterministic resource cleanup.

    Use only where browser rendering is required and automated access is
    permitted. This transport does not evade access restrictions and does not
    install browser binaries.
    """

    def __init__(
        self,
        *,
        browser_name: BrowserName = "chromium",
        browser_channel: str | None = None,
        headless: bool = True,
        timeout_seconds: float = 30.0,
        user_agent: str | None = None,
    ) -> None:
        if timeout_seconds <= 0:
            raise ValueError("timeout_seconds must be greater than zero.")
        self._browser_name = browser_name
        self._browser_channel = browser_channel
        self._headless = headless
        self._timeout_ms = int(timeout_seconds * 1000)
        self._user_agent = user_agent
        self._exit_stack: AsyncExitStack | None = None
        self._playwright: Playwright | None = None
        self._browser: Browser | None = None
        self._context: BrowserContext | None = None

    async def __aenter__(self) -> "PlaywrightTransport":
        """Launch the configured browser and prepare an isolated context."""
        exit_stack = AsyncExitStack()
        await exit_stack.__aenter__()
        self._exit_stack = exit_stack

        try:
            playwright = await exit_stack.enter_async_context(async_playwright())
            self._playwright = playwright
            browser_type = getattr(playwright, self._browser_name)
            browser = await browser_type.launch(
                channel=self._browser_channel,
                headless=self._headless,
            )
            self._browser = browser
            exit_stack.push_async_callback(browser.close)
            context = (
                await browser.new_context()
                if self._user_agent is None
                else await browser.new_context(user_agent=self._user_agent)
            )
            self._context = context
            exit_stack.push_async_callback(context.close)
        except BaseException:
            self._exit_stack = None
            await exit_stack.aclose()
            raise

        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        """Close the browser context, browser, and Playwright manager."""
        exit_stack, self._exit_stack = self._exit_stack, None
        self._context = None
        self._browser = None
        self._playwright = None
        if exit_stack is not None:
            await exit_stack.aclose()

    async def fetch(self, url: str) -> PageResponse:
        """Render a URL and return the main document response and page HTML."""
        if self._context is None:
            raise RuntimeError(
                "Use PlaywrightTransport inside an 'async with' block."
            )

        page = await self._context.new_page()
        try:
            response = await page.goto(
                url,
                wait_until="domcontentloaded",
                timeout=self._timeout_ms,
            )
            if response is None:
                raise RequestFailedError(
                    "Browser navigation did not return a main document response."
                )
            text = await page.content()
            return PageResponse(
                requested_url=url,
                final_url=page.url,
                status_code=response.status,
                headers=await response.all_headers(),
                body=text.encode("utf-8"),
                text=text,
            )
        except PlaywrightError as error:
            network_error = re.search(r"net::ERR_[A-Z_]+", str(error))
            detail = network_error.group(0) if network_error else type(error).__name__
            raise RequestFailedError(
                f"Browser navigation failed ({detail})."
            ) from None
        finally:
            await page.close()
