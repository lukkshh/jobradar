"""Playwright-based asynchronous browser page transport."""

import asyncio
import math
import re
from contextlib import AsyncExitStack
from types import TracebackType

from playwright.async_api import (
    Browser,
    BrowserContext,
    Playwright,
    async_playwright,
)
from playwright.async_api import Error as PlaywrightError

from jobradar.transport.types import PageResponse, RequestFailedError


class PlaywrightTransport:
    """Render pages in a browser context with deterministic resource cleanup.

    Use only where browser rendering is required and automated access is
    permitted. This transport does not evade access restrictions and does not
    install browser binaries.
    """

    def __init__(
        self,
        *,
        headless: bool = True,
        timeout_seconds: float = 30.0,
        min_interval_seconds: float = 2.0,
    ) -> None:
        if not math.isfinite(timeout_seconds) or timeout_seconds <= 0:
            raise ValueError("timeout_seconds must be greater than zero.")
        if not math.isfinite(min_interval_seconds) or min_interval_seconds < 0:
            raise ValueError("min_interval_seconds must be finite and non-negative.")
        self._headless = headless
        self._timeout_ms = int(timeout_seconds * 1000)
        self._min_interval_seconds = min_interval_seconds
        self._navigation_lock = asyncio.Lock()
        self._next_navigation_at = 0.0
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
            browser = await playwright.chromium.launch(headless=self._headless)
            self._browser = browser
            exit_stack.push_async_callback(browser.close)
            context = await browser.new_context()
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

    async def fetch(
        self, url: str, *, wait_for_selector: str | None = None
    ) -> PageResponse:
        """Render a URL and return the main document response and page HTML."""
        if self._context is None:
            raise RuntimeError("Use PlaywrightTransport inside an 'async with' block.")

        await self._wait_for_navigation_slot()
        page = await self._context.new_page()
        try:
            page.set_default_timeout(self._timeout_ms)
            page.set_default_navigation_timeout(self._timeout_ms)
            response = await page.goto(
                url,
                wait_until="domcontentloaded",
                timeout=self._timeout_ms,
            )
            if response is None:
                raise RequestFailedError(
                    "Browser navigation did not return a main document response."
                )
            if wait_for_selector is not None and response.status < 400:
                await page.locator(wait_for_selector).first.wait_for(
                    state="attached", timeout=self._timeout_ms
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
            raise RequestFailedError(f"Browser navigation failed ({detail}).") from None
        finally:
            await page.close()

    async def user_agent(self) -> str:
        """Return Chromium's actual user agent without overriding it."""
        if self._context is None:
            raise RuntimeError("Use PlaywrightTransport inside an 'async with' block.")

        page = await self._context.new_page()
        try:
            user_agent = await page.evaluate("navigator.userAgent")
            if not isinstance(user_agent, str):
                raise RequestFailedError("Browser did not report a user agent.")
            return user_agent
        except PlaywrightError as error:
            raise RequestFailedError(
                f"Browser initialization failed ({type(error).__name__})."
            ) from None
        finally:
            await page.close()

    async def _wait_for_navigation_slot(self) -> None:
        async with self._navigation_lock:
            loop = asyncio.get_running_loop()
            now = loop.time()
            wait_seconds = max(0.0, self._next_navigation_at - now)
            self._next_navigation_at = (
                max(now, self._next_navigation_at) + self._min_interval_seconds
            )
            if wait_seconds:
                await asyncio.sleep(wait_seconds)
