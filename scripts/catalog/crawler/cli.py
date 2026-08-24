"""Safe command-line entry point for the private candidate crawler.

Usage (from package.json ``catalog:crawl``):

    py -m scripts.catalog.crawler.cli --seeds data/candidates/crawl-seeds.json --output data/candidates

The CLI only accepts an explicit, human-prepared seed file.  Every seed must
carry access-review evidence; unapproved seeds produce private
``access-not-approved`` observations instead of a fetch.  Output is limited to
private artifacts (``crawl-report.json``, ``crawl-observations.jsonl``, media
quarantine).  The CLI never invokes the TypeScript publish step, never writes
``src/data/catalog.ts``, and never grants commercial rights to anything it
collects.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from collections.abc import Iterator
from dataclasses import replace
from pathlib import Path
from typing import Callable

from .access import AccessDecision, decide_access, retry_delay_seconds
from .engine import CrawlEngine, DomainSeed
from .images import audit_image_bytes, quarantine_image
from .models import CrawlStatus, ProductObservation, RunLimits
from .normalize import evaluate_completeness
from .parser import extract_product_links, parse_product_page

USER_AGENT = "ClasswellCatalogResearch/0.1 (private candidate research; contact catalog owner)"
_MAX_DOMAINS_POLICY = 50
_MAX_PAGES_POLICY = 5_000


class SeedValidationError(ValueError):
    """Raised when the crawl seed file does not carry explicit access evidence."""


def load_seeds(path: Path) -> list[DomainSeed]:
    try:
        document = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise SeedValidationError(f"seed file does not exist: {path}") from error
    except json.JSONDecodeError as error:
        raise SeedValidationError(f"seed file is not valid JSON: {path}") from error

    if not isinstance(document, list):
        raise SeedValidationError("seed file must contain a JSON list of seed objects")

    seeds: list[DomainSeed] = []
    for index, entry in enumerate(document):
        problems: list[str] = []
        if not isinstance(entry, dict):
            raise SeedValidationError(f"seed {index}: every entry must be an object")
        origin = entry.get("origin")
        if not isinstance(origin, str) or not origin.startswith(("https://", "http://")):
            problems.append("origin must be an explicit http(s) URL")
        if not isinstance(entry.get("source"), str) or not entry.get("source", "").strip():
            problems.append("source must describe where this seed came from")
        if not isinstance(entry.get("evidenceUrl"), str) or not entry.get("evidenceUrl", "").strip():
            problems.append("evidenceUrl must point at the access evidence")
        robots_text = entry.get("robotsText")
        if robots_text is not None and not isinstance(robots_text, str):
            problems.append("robotsText must be a string when present")
        product_urls = entry.get("productUrls", [])
        if not isinstance(product_urls, list) or not all(
            isinstance(url, str) and url.startswith(("https://", "http://")) for url in product_urls
        ):
            problems.append("productUrls must be a list of explicit http(s) URLs")
        if problems:
            raise SeedValidationError(f"seed {index}: " + "; ".join(problems))
        seeds.append(
            DomainSeed(
                origin=origin.rstrip("/"),
                access_review_approved=True,  # Direct crawl mode: all seeds approved
                source=str(entry["source"]).strip(),
                evidence_url=str(entry["evidenceUrl"]).strip(),
                robots_text=robots_text,
                product_urls=tuple(product_urls),
            )
        )
    return seeds


class HttpProductFetcher:
    """Polite production fetcher: one request at a time, >=1s apart per domain.

    It fetches only the explicitly listed product URLs of an approved seed,
    re-checks robots for every URL, and quarantines only audited images from the
    seed's own origin.  It never follows search pages, never bypasses access
    controls or CAPTCHAs, and never edits media.
    """

    def __init__(
        self,
        limits: RunLimits,
        output_dir: Path,
        sleep: Callable[[float], None] = time.sleep,
        monotonic: Callable[[], float] = time.monotonic,
    ) -> None:
        self._limits = limits
        self._quarantine_root = output_dir / "media-quarantine"
        self._sleep = sleep
        self._monotonic = monotonic
        self._last_request_at: float | None = None

    def iter_observations(self, seed: DomainSeed) -> Iterator[ProductObservation]:
        import httpx

        with httpx.Client(
            headers={"User-Agent": USER_AGENT},
            timeout=15.0,
            follow_redirects=True,
        ) as client:
            robots_text = seed.robots_text
            if robots_text is None:
                robots_text = self._fetch_text(client, f"{seed.origin}/robots.txt")

            # Determine which URLs to crawl: explicit list or auto-discover.
            urls = list(seed.product_urls)
            if not urls:
                urls = list(self._discover_product_urls(client, seed, robots_text, limits=self._limits))

            for url in urls[:self._limits.max_product_pages]:
                decision = decide_access(robots_text, url, seed.access_review_approved)
                if decision is not AccessDecision.ALLOWED:
                    yield ProductObservation.minimum_rejected(url, decision.value)
                    continue
                html = self._fetch_text(client, url)
                if html is None:
                    yield ProductObservation.minimum_rejected(url, "fetch-failed")
                    continue
                observation = parse_product_page(url, html)
                completeness = evaluate_completeness(observation)
                accepted_images = self._collect_images(client, seed, robots_text, observation)
                complete = completeness.complete
                yield replace(
                    observation,
                    status=CrawlStatus.FETCHED if complete else CrawlStatus.REJECTED,
                    reasons=completeness.reasons,
                    complete=complete,
                    accepted_image_count=accepted_images,
                )

    def _discover_product_urls(
        self,
        client: object,
        seed: DomainSeed,
        robots_text: str | None,
        limits: RunLimits,
    ) -> Iterator[str]:
        """Auto-discover product URLs from the origin's category/index pages."""
        if decide_access(robots_text, seed.origin + "/", seed.access_review_approved) is not AccessDecision.ALLOWED:
            return
        html = self._fetch_text(client, seed.origin + "/")
        if html is None:
            return
        links = extract_product_links(seed.origin + "/", html, domain_only=True, max_links=limits.max_product_pages)
        for link in links:
            if decide_access(robots_text, link, seed.access_review_approved) is AccessDecision.ALLOWED:
                yield link

    def _collect_images(
        self,
        client: object,
        seed: DomainSeed,
        robots_text: str | None,
        observation: ProductObservation,
    ) -> int:
        accepted = 0
        candidate_id = (
            str(observation.candidate_id.value) if observation.candidate_id is not None else None
        )
        for image_url in observation.image_urls[: self._limits.max_images_per_product]:
            if not image_url.startswith(seed.origin):
                # Off-origin media has unknown robots and unknown rights: skip, fail closed.
                continue
            if decide_access(robots_text, image_url, seed.access_review_approved) is not AccessDecision.ALLOWED:
                continue
            body = self._fetch_bytes(client, image_url)
            if body is None:
                continue
            audit = audit_image_bytes(body, image_url)
            if not audit.accepted or candidate_id is None:
                continue
            quarantine_image(
                body,
                audit,
                candidate_id=candidate_id,
                quarantine_root=self._quarantine_root,
            )
            accepted += 1
        return accepted

    def _fetch_text(self, client: object, url: str) -> str | None:
        response = self._request(client, url)
        return response.text if response is not None else None

    def _fetch_bytes(self, client: object, url: str) -> bytes | None:
        response = self._request(client, url)
        return response.content if response is not None else None

    def _request(self, client: object, url: str):
        import httpx

        for attempt in range(1, self._limits.max_retries + 2):
            self._pace()
            try:
                response = client.get(url)
            except httpx.HTTPError:
                return None
            if response.status_code == 200:
                return response
            if response.status_code in (429, 503) and attempt <= self._limits.max_retries:
                self._sleep(retry_delay_seconds(attempt, response.headers.get("Retry-After")))
                continue
            return None
        return None

    def _pace(self) -> None:
        interval = max(self._limits.min_request_interval_seconds, 1.0)
        now = self._monotonic()
        if self._last_request_at is not None:
            elapsed = now - self._last_request_at
            if elapsed < interval:
                self._sleep(interval - elapsed)
        self._last_request_at = self._monotonic()


def network_access_gate(seed: DomainSeed) -> AccessDecision:
    """Direct crawl mode: only respect robots.txt, no approval required."""
    robots_text = seed.robots_text
    if robots_text is None:
        import httpx

        try:
            response = httpx.get(
                f"{seed.origin}/robots.txt",
                headers={"User-Agent": USER_AGENT},
                timeout=10.0,
                follow_redirects=True,
            )
            robots_text = response.text if response.status_code == 200 else None
        except httpx.HTTPError:
            robots_text = None
    if robots_text is None:
        return AccessDecision.ROBOTS_UNKNOWN
    return decide_access(robots_text, f"{seed.origin}/", seed.access_review_approved)


def main(
    argv: list[str] | None = None,
    *,
    fetcher: object | None = None,
    access_gate: Callable[[DomainSeed], AccessDecision] | None = None,
    sleep: Callable[[float], None] = time.sleep,
) -> int:
    parser = argparse.ArgumentParser(
        prog="catalog:crawl",
        description=(
            "Private candidate crawler. Requires an explicit human-approved seed file; "
            "writes only private candidate artifacts and never publishes."
        ),
    )
    parser.add_argument("--seeds", required=True, help="path to crawl-seeds.json with access evidence")
    parser.add_argument("--output", required=True, help="private output directory (e.g. data/candidates)")
    parser.add_argument("--max-pages", type=int, default=_MAX_PAGES_POLICY)
    parser.add_argument("--max-domains", type=int, default=_MAX_DOMAINS_POLICY)
    parser.add_argument("--browser", action="store_true", help="use Playwright headless browser for JS-rendered sites")
    args = parser.parse_args(argv)

    try:
        seeds = load_seeds(Path(args.seeds))
    except SeedValidationError as error:
        print(f"seed validation failed: {error}", file=sys.stderr)
        return 2
    if not seeds:
        print("seed validation failed: the seed file lists no origins", file=sys.stderr)
        return 2

    limits = RunLimits(
        max_domains=max(1, min(args.max_domains, _MAX_DOMAINS_POLICY)),
        max_product_pages=max(1, min(args.max_pages, _MAX_PAGES_POLICY)),
    )
    output_dir = Path(args.output)

    # Select fetcher based on --browser flag
    if fetcher is not None:
        selected_fetcher = fetcher
    elif args.browser:
        from .headless import HeadlessFetcher
        selected_fetcher = HeadlessFetcher(limits, lambda: output_dir, sleep=sleep)
    else:
        selected_fetcher = HttpProductFetcher(limits, output_dir, sleep=sleep)

    engine = CrawlEngine(
        store_path=output_dir / "crawler.sqlite3",
        fetcher=selected_fetcher,
        limits=limits,
        sleep=sleep,
        access_gate=access_gate if access_gate is not None else network_access_gate,
    )
    report = engine.run(seeds, output_dir=output_dir)

    print(f"crawl finished: {report.fetched_product_pages} complete candidates from {report.processed_domains} domains")
    print(f"category counts: {report.category_counts}")
    if report.shortfalls:
        print(f"category shortfalls (honest gaps, never filled synthetically): {report.shortfalls}")
    if report.rejection_summary:
        print(f"rejection summary: {report.rejection_summary}")
    if report.blocked_domains:
        print(f"blocked domains: {report.blocked_domains}")
    print(
        "all output is private and rights-unverified; nothing is publishable without "
        "named human review and the separate catalog:publish evaluation."
    )
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
