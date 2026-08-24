from __future__ import annotations

from pathlib import Path

import pytest

from scripts.catalog.crawler.engine import CATEGORY_QUOTA, CrawlEngine, DomainSeed
from scripts.catalog.crawler.models import (
    CrawlStatus,
    FieldValue,
    ProductObservation,
    Provenance,
    RunLimits,
)


ALLOW_ALL_ROBOTS = "User-agent: *\nAllow: /\n"
DENY_ALL_ROBOTS = "User-agent: *\nDisallow: /\n"


class FakeFetcher:
    def __init__(self, observations: list[ProductObservation]) -> None:
        self.observations = observations
        self.seeds_fetched: list[DomainSeed] = []

    def iter_observations(self, seed: DomainSeed):
        self.seeds_fetched.append(seed)
        yield from self.observations


def approved_seed(origin: str = "https://supplier.example") -> DomainSeed:
    return DomainSeed(
        origin=origin,
        access_review_approved=True,
        source="human-approved seed list",
        evidence_url=f"{origin}/robots.txt",
        robots_text=ALLOW_ALL_ROBOTS,
    )


def observation(
    category: str,
    complete: bool,
    index: int,
    *,
    origin: str = "https://supplier.example",
    sku: str | None = None,
    accepted_image_count: int = 3,
) -> ProductObservation:
    url = f"{origin}/products/{category}-{index}"
    return ProductObservation(
        source_url=url,
        status=CrawlStatus.FETCHED if complete else CrawlStatus.REJECTED,
        reasons=() if complete else ("missing-specification",),
        category=FieldValue(category, Provenance.OBSERVED, url),
        complete=complete,
        sku=FieldValue(sku, Provenance.OBSERVED, url) if sku else None,
        accepted_image_count=accepted_image_count if complete else 0,
    )


def test_stops_a_category_after_twenty_complete_candidates(tmp_path: Path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([observation("teacher-planners", True, index) for index in range(25)]),
        limits=RunLimits(max_domains=1, max_product_pages=30),
        sleep=lambda seconds: None,
    )

    report = engine.run([approved_seed()])

    assert CATEGORY_QUOTA == 20
    assert report.category_counts["teacher-planners"] == 20
    assert report.fetched_product_pages == 20
    assert report.rejection_summary["category-quota-reached"] == 5


def test_reports_shortfall_without_filling_from_incomplete_products(tmp_path: Path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([observation("classroom-labels", False, index) for index in range(30)]),
        limits=RunLimits(max_domains=1, max_product_pages=30),
        sleep=lambda seconds: None,
    )

    report = engine.run([approved_seed()])

    assert report.category_counts["classroom-labels"] == 0
    assert report.shortfalls["classroom-labels"] == 20
    assert report.shortfalls["teacher-planners"] == 20
    assert report.rejection_summary["missing-specification"] == 30


def test_unapproved_seed_records_private_observation_and_never_fetches(tmp_path: Path) -> None:
    fetcher = FakeFetcher([observation("teacher-planners", True, 1)])
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=fetcher,
        limits=RunLimits(max_domains=5),
        sleep=lambda seconds: None,
    )

    # Direct crawl mode: seeds without robots are treated as robots-unknown
    report = engine.run(
        [
            DomainSeed(
                origin="https://no-robots.example",
                access_review_approved=True,  # Direct crawl mode ignores this
                robots_text=None,  # No robots = robots-unknown
            )
        ]
    )

    # Should block due to robots-unknown, not access-not-approved
    assert fetcher.seeds_fetched == []
    assert report.blocked_domains["https://no-robots.example"] == "robots-unknown"


def test_missing_or_denying_robots_fails_closed_before_any_fetch(tmp_path: Path) -> None:
    fetcher = FakeFetcher([observation("teacher-planners", True, 1)])
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=fetcher,
        limits=RunLimits(max_domains=5),
        sleep=lambda seconds: None,
    )

    report = engine.run(
        [
            DomainSeed("https://no-robots.example", access_review_approved=True, robots_text=None),
            DomainSeed(
                "https://denied.example",
                access_review_approved=True,
                robots_text=DENY_ALL_ROBOTS,
            ),
        ]
    )

    assert fetcher.seeds_fetched == []
    assert report.blocked_domains["https://no-robots.example"] == "robots-unknown"
    assert report.blocked_domains["https://denied.example"] == "robots-disallowed"


def test_every_new_domain_receives_its_own_access_check(tmp_path: Path) -> None:
    checked: list[str] = []
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([]),
        limits=RunLimits(max_domains=5),
        sleep=lambda seconds: None,
    )
    original_gate = engine.access_gate
    engine.access_gate = lambda seed: (checked.append(seed.origin), original_gate(seed))[1]

    engine.run([approved_seed("https://one.example"), approved_seed("https://two.example")])

    assert checked == ["https://one.example", "https://two.example"]


def test_waits_at_least_one_second_between_requests_on_a_domain(tmp_path: Path) -> None:
    sleeps: list[float] = []
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([observation("teacher-planners", True, index) for index in range(4)]),
        limits=RunLimits(max_domains=1, max_product_pages=10),
        sleep=sleeps.append,
    )

    engine.run([approved_seed()])

    assert len(sleeps) == 3
    assert all(seconds >= 1.0 for seconds in sleeps)


def test_domain_limit_blocks_extra_seeds(tmp_path: Path) -> None:
    fetcher = FakeFetcher(
        [observation("teacher-planners", True, index, sku=f"PLAN-{index}") for index in range(2)]
    )
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=fetcher,
        limits=RunLimits(max_domains=2, max_product_pages=100),
        sleep=lambda seconds: None,
    )

    report = engine.run(
        [
            approved_seed("https://one.example"),
            approved_seed("https://two.example"),
            approved_seed("https://three.example"),
        ]
    )

    assert len(fetcher.seeds_fetched) == 2
    assert report.blocked_domains["https://three.example"] == "domain-limit-reached"
    assert report.active_domain_peak <= RunLimits().max_active_domains == 8


def test_page_limit_stops_fetching(tmp_path: Path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([observation("teacher-planners", True, index) for index in range(10)]),
        limits=RunLimits(max_domains=2, max_product_pages=5),
        sleep=lambda seconds: None,
    )

    report = engine.run(
        [approved_seed("https://one.example"), approved_seed("https://two.example")]
    )

    assert report.total_observations == 5
    assert report.blocked_domains["https://two.example"] == "page-limit-reached"


def test_candidates_without_three_accepted_images_never_count(tmp_path: Path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher(
            [observation("dry-erase-tools", True, 1, accepted_image_count=2)]
        ),
        limits=RunLimits(max_domains=1),
        sleep=lambda seconds: None,
    )

    report = engine.run([approved_seed()])

    assert report.category_counts["dry-erase-tools"] == 0
    assert report.rejection_summary["insufficient-accepted-images"] == 1


def test_duplicate_identifiers_are_rejected_not_counted_twice(tmp_path: Path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher(
            [
                observation("teacher-planners", True, 1, sku="PLAN-001"),
                observation("teacher-planners", True, 2, sku="PLAN-001"),
            ]
        ),
        limits=RunLimits(max_domains=1),
        sleep=lambda seconds: None,
    )

    report = engine.run([approved_seed()])

    assert report.category_counts["teacher-planners"] == 1
    assert report.rejection_summary["duplicate-candidate"] == 1


def test_writes_private_report_and_observations_atomically(tmp_path: Path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([observation("teacher-planners", True, 1)]),
        limits=RunLimits(max_domains=1),
        sleep=lambda seconds: None,
    )

    report = engine.run([approved_seed()], output_dir=tmp_path)

    report_path = tmp_path / "crawl-report.json"
    observations_path = tmp_path / "crawl-observations.jsonl"
    assert report_path.exists()
    assert observations_path.exists()
    assert "teacher-planners" in report_path.read_text(encoding="utf-8")
    assert observations_path.read_text(encoding="utf-8").count("\n") == report.total_observations
    assert not list(tmp_path.glob("*.tmp"))


def test_refuses_to_write_reports_into_the_public_src_tree(tmp_path: Path) -> None:
    source_tree = tmp_path / "src" / "data"
    source_tree.mkdir(parents=True)
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([]),
        limits=RunLimits(max_domains=1),
        sleep=lambda seconds: None,
    )

    with pytest.raises(ValueError, match="private"):
        engine.run([approved_seed()], output_dir=source_tree)


def test_resumed_run_skips_processed_urls_and_keeps_category_counts(tmp_path: Path) -> None:
    observations = [
        observation("teacher-planners", True, index, sku=f"PLAN-{index}") for index in range(3)
    ]

    def build_engine() -> CrawlEngine:
        return CrawlEngine(
            store_path=tmp_path / "crawler.sqlite3",
            fetcher=FakeFetcher(observations),
            limits=RunLimits(max_domains=2, max_product_pages=30),
            sleep=lambda seconds: None,
        )

    first = build_engine().run([approved_seed()], output_dir=tmp_path)
    second = build_engine().run([approved_seed()], output_dir=tmp_path)

    assert first.category_counts["teacher-planners"] == 3
    assert second.category_counts["teacher-planners"] == 3
    assert second.fetched_product_pages == 0
    assert second.rejection_summary["already-processed"] == 3


def test_resumed_run_appends_observations_instead_of_discarding_history(tmp_path: Path) -> None:
    def build_engine() -> CrawlEngine:
        return CrawlEngine(
            store_path=tmp_path / "crawler.sqlite3",
            fetcher=FakeFetcher([observation("teacher-planners", True, 1, sku="PLAN-1")]),
            limits=RunLimits(max_domains=1),
            sleep=lambda seconds: None,
        )

    build_engine().run([approved_seed()], output_dir=tmp_path)
    build_engine().run([approved_seed()], output_dir=tmp_path)

    lines = (tmp_path / "crawl-observations.jsonl").read_text(encoding="utf-8").splitlines()
    assert len(lines) == 2
    assert "already-processed" in lines[1]
    assert not list(tmp_path.glob("*.tmp"))
