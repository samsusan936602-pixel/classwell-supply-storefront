"""Playwright-based headless browser fetcher for JavaScript-rendered sites.

This module provides a fallback fetcher for sites that use client-side rendering.
It renders JavaScript, waits for product content to appear, and extracts the
final DOM for our existing parser. It respects the same access controls and
rate limits as the httpx-based fetcher.
"""

from __future__ import annotations

import time
from collections.abc import Iterator
from dataclasses import replace
from typing import Callable
from urllib.parse import urlsplit

from .access import (
    AccessDecision,
    crawl_delay_seconds,
    decide_access,
    retry_delay_seconds,
)
from .images import audit_image_bytes, quarantine_image
from .models import CrawlStatus, ProductObservation, RunLimits
from .normalize import evaluate_completeness
from .parser import extract_product_links, parse_product_page
from .engine import DomainSeed

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36"
_APPROVED_IMAGE_CDN_HOSTS = frozenset({
    "dkc1jod44tx5p.cloudfront.net",
    "cdn11.bigcommerce.com",
    "cdn.teachercreated.com",
    "dmzn2b8hkpq8b.cloudfront.net",
})


class HeadlessFetcher:
    """Playwright-based fetcher that renders JavaScript before parsing.

    Use this for sites that require client-side rendering. The fetcher:
    - Respects robots.txt (pre-checked in seeds)
    - Uses realistic browser user-agent
    - Waits for product content to load
    - Extracts final DOM for our existing parser
    - Maintains rate limits (1 second between requests)
    """

    def __init__(
        self,
        limits: RunLimits,
        output_dir: Callable[[], object],
        sleep: Callable[[float], None] = time.sleep,
        headless: bool = True,
        monotonic: Callable[[], float] = time.monotonic,
    ) -> None:
        self._limits = limits
        self._output_dir = output_dir
        self._sleep = sleep
        self._headless = headless
        self._monotonic = monotonic
        self._last_request_at: float | None = None
        self._request_interval_seconds = max(
            self._limits.min_request_interval_seconds, 3.0
        )

    def iter_observations(self, seed: DomainSeed) -> Iterator[ProductObservation]:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=self._headless)

            try:
                # Get robots if not provided
                robots_text = seed.robots_text
                self._start_seed()
                if robots_text is None:
                    ctx = self._new_context(browser)
                    page = ctx.new_page()
                    robots_text = self._fetch_with_browser(page, f"{seed.origin}/robots.txt")
                    ctx.close()

                self._set_seed_request_interval(robots_text)

                # Discover product URLs
                urls = list(seed.product_urls)
                if not urls:
                    ctx = self._new_context(browser)
                    page = ctx.new_page()
                    urls = list(self._discover_urls(page, seed, robots_text))
                    ctx.close()

                # Crawl each URL with a fresh context to avoid bot fingerprinting
                for url in urls[:self._limits.max_product_pages]:
                    decision = decide_access(robots_text, url, seed.access_review_approved)
                    if decision is not AccessDecision.ALLOWED:
                        yield ProductObservation.minimum_rejected(url, decision.value)
                        continue

                    ctx = self._new_context(browser)
                    page = ctx.new_page()
                    try:
                        html = self._fetch_with_browser(page, url)
                        if html is None:
                            yield ProductObservation.minimum_rejected(url, "fetch-failed")
                            continue

                        observation = parse_product_page(url, html)
                        completeness = evaluate_completeness(observation)
                        accepted_images = self._collect_images(
                            page, seed, robots_text, observation
                        )
                        complete = completeness.complete
                        yield replace(
                            observation,
                            status=CrawlStatus.FETCHED if complete else CrawlStatus.REJECTED,
                            reasons=completeness.reasons,
                            complete=complete,
                            accepted_image_count=accepted_images,
                        )
                    finally:
                        ctx.close()
            finally:
                browser.close()

    def _new_context(self, browser: object) -> object:
        """Create a fresh browser context with stealth settings."""
        context = browser.new_context(
            user_agent=USER_AGENT,
            viewport={"width": 1920, "height": 1080},
            java_script_enabled=True,
            locale="en-US",
            timezone_id="America/New_York",
        )
        context.add_init_script("""
            Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        """)
        return context

    def _fetch_with_browser(self, page: object, url: str) -> str | None:
        """Fetch a URL using the headless browser, waiting for JS to render."""
        self._pace()
        try:
            # Use domcontentloaded to avoid timeout on heavy pages
            response = page.goto(url, wait_until="domcontentloaded", timeout=30000)
            if response and response.status == 200:
                # Wait for JS to render product content, but with timeout
                page.wait_for_timeout(5000)
                content = page.content()
                # For text files like robots.txt, extract raw text from HTML wrapper
                if url.endswith('/robots.txt'):
                    content = self._extract_raw_text(content)
                return content
            else:
                import sys
                status = response.status if response else "no response"
                print(f"  [DEBUG] fetch failed: status={status} url={url}", file=sys.stderr)
            return None
        except Exception as e:
            import sys
            print(f"  [DEBUG] fetch exception: {type(e).__name__}: {e} url={url}", file=sys.stderr)
            return None

    def _extract_raw_text(self, html: str) -> str:
        """Extract raw text from HTML-wrapped text files (e.g., robots.txt)."""
        # Remove HTML tags while preserving content
        import re
        # Remove HTML wrapper
        text = re.sub(r'<[^>]+>', '', html)
        # Decode HTML entities
        text = text.replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
        return text.strip()

    def _discover_urls(
        self,
        page: object,
        seed: DomainSeed,
        robots_text: str | None,
    ) -> Iterator[str]:
        """Auto-discover product URLs by navigating category pages."""
        if decide_access(robots_text, seed.origin + "/", seed.access_review_approved) is not AccessDecision.ALLOWED:
            return

        html = self._fetch_with_browser(page, seed.origin + "/")
        if html is None:
            return

        # Find category pages first
        category_links = extract_product_links(seed.origin + "/", html, domain_only=True, max_links=50)
        
        found_products: set[str] = set()
        
        # Navigate to category pages to find product elements
        for category_url in category_links:
            if len(found_products) >= self._limits.max_product_pages:
                break
            if decide_access(robots_text, category_url, seed.access_review_approved) is not AccessDecision.ALLOWED:
                continue
            
            cat_html = self._fetch_with_browser(page, category_url)
            if cat_html is None:
                continue
            
            # Look for product elements with data-product-id
            try:
                product_elements = page.query_selector_all('[data-product-id]')
                for elem in product_elements:
                    if len(found_products) >= self._limits.max_product_pages:
                        break
                    anchor = elem.query_selector('a[href]')
                    if anchor:
                        href = anchor.get_attribute('href')
                        if href:
                            if href.startswith('/'):
                                href = seed.origin.rstrip('/') + href
                            if href.startswith(seed.origin) and href not in found_products:
                                found_products.add(href)
                                if decide_access(robots_text, href, seed.access_review_approved) is AccessDecision.ALLOWED:
                                    yield href
            except Exception:
                continue

    def _collect_images(
        self,
        page: object,
        seed: DomainSeed,
        robots_text: str | None,
        observation: ProductObservation,
    ) -> int:
        """Download and audit images using the headless browser."""
        accepted = 0
        candidate_id = (
            str(observation.candidate_id.value) if observation.candidate_id is not None else None
        )
        for image_url in observation.image_urls[: self._limits.max_images_per_product]:
            if not _is_allowed_image_url(seed.origin, image_url):
                continue
            if decide_access(robots_text, image_url, seed.access_review_approved) is not AccessDecision.ALLOWED:
                continue

            self._pace()
            try:
                response = page.request.get(image_url, timeout=15000)
                if response.status != 200:
                    continue
                body = response.body()
                audit = audit_image_bytes(body, image_url)
                if not audit.accepted or candidate_id is None:
                    continue
                quarantine_image(
                    body,
                    audit,
                    candidate_id=candidate_id,
                    quarantine_root=self._output_dir() / "media-quarantine",
                )
                accepted += 1
            except Exception:
                continue
        return accepted

    def _pace(self) -> None:
        """Maintain rate limit: at least 3 seconds between requests to avoid bot detection."""
        interval = self._request_interval_seconds
        now = self._monotonic()
        if self._last_request_at is not None:
            elapsed = now - self._last_request_at
            if elapsed < interval:
                self._sleep(interval - elapsed)
        self._last_request_at = self._monotonic()

    def _set_seed_request_interval(self, robots_text: str | None) -> None:
        """Use the most conservative interval declared for the active seed."""
        self._request_interval_seconds = max(
            self._limits.min_request_interval_seconds,
            3.0,
            crawl_delay_seconds(robots_text),
        )

    def _start_seed(self) -> None:
        """Reset request pacing before beginning a new seed."""
        self._last_request_at = None
        self._set_seed_request_interval(None)


def _is_allowed_image_url(seed_origin: str, image_url: str) -> bool:
    """Allow the approved source origin and exact, reviewed image-CDN hosts."""
    source = urlsplit(image_url)
    origin = urlsplit(seed_origin)
    if source.scheme != "https" or not source.hostname:
        return False
    return source.hostname.lower() in {
        host for host in (origin.hostname, *_APPROVED_IMAGE_CDN_HOSTS) if host
    }
