from pathlib import Path

from scripts.catalog.crawler.headless import HeadlessFetcher, _is_allowed_image_url
from scripts.catalog.crawler.models import RunLimits


def test_allows_only_exact_approved_image_cdn_hosts() -> None:
    origin = "https://www.carsondellosa.com"

    assert _is_allowed_image_url(
        origin,
        "https://cdn11.bigcommerce.com/s-swdvv2w64y/images/stencil/1000x1000/products/1.jpg",
    )
    assert _is_allowed_image_url(
        origin,
        "https://cdn.teachercreated.com/covers/600w/735206.jpg",
    )
    assert _is_allowed_image_url(
        origin,
        "https://dmzn2b8hkpq8b.cloudfront.net/images/product/1000x1000/example.jpg",
    )
    assert not _is_allowed_image_url(
        origin,
        "https://cdn11.bigcommerce.com.attacker.example/products/1.jpg",
    )


def test_headless_fetcher_paces_browser_requests_at_declared_crawl_delay() -> None:
    sleeps: list[float] = []
    fetcher = HeadlessFetcher(
        RunLimits(min_request_interval_seconds=1.0),
        output_dir=lambda: Path("."),
        sleep=sleeps.append,
        monotonic=lambda: 0.0,
    )

    fetcher._start_seed()
    fetcher._set_seed_request_interval("User-agent: *\nCrawl-delay: 10\nAllow: /\n")
    fetcher._pace()
    fetcher._pace()

    assert sleeps == [10.0]


def test_headless_fetcher_resets_pacing_state_for_each_seed() -> None:
    sleeps: list[float] = []
    clock = [0.0]
    fetcher = HeadlessFetcher(
        RunLimits(min_request_interval_seconds=1.0),
        output_dir=lambda: Path("."),
        sleep=sleeps.append,
        monotonic=lambda: clock[0],
    )

    fetcher._start_seed()
    fetcher._set_seed_request_interval("User-agent: *\nCrawl-delay: 10\nAllow: /\n")
    fetcher._pace()

    clock[0] = 1.0
    fetcher._start_seed()
    fetcher._set_seed_request_interval("User-agent: *\nCrawl-delay: 7\nAllow: /\n")
    fetcher._pace()

    clock[0] = 2.0
    fetcher._pace()

    assert sleeps == [6.0]


def test_headless_fetcher_preserves_robots_fetch_timing_when_delay_is_learned() -> None:
    sleeps: list[float] = []
    fetcher = HeadlessFetcher(
        RunLimits(min_request_interval_seconds=1.0),
        output_dir=lambda: Path("."),
        sleep=sleeps.append,
        monotonic=lambda: 0.0,
    )

    fetcher._start_seed()
    fetcher._pace()
    fetcher._set_seed_request_interval("User-agent: *\nCrawl-delay: 10\nAllow: /\n")
    fetcher._pace()

    assert sleeps == [10.0]
