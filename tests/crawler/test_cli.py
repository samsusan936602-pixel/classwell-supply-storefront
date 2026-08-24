from __future__ import annotations

import json
from pathlib import Path

import pytest

from scripts.catalog.crawler.cli import SeedValidationError, load_seeds, main
from scripts.catalog.crawler.engine import DomainSeed
from scripts.catalog.crawler.models import (
    CrawlStatus,
    FieldValue,
    ProductObservation,
    Provenance,
)


ALLOW_ALL_ROBOTS = "User-agent: *\nAllow: /\n"


def write_seeds(path: Path, payload: object) -> Path:
    path.write_text(json.dumps(payload), encoding="utf-8")
    return path


def valid_seed_entry() -> dict[str, object]:
    return {
        "origin": "https://supplier.example",
        "accessReviewApproved": True,
        "source": "human-approved supplier list",
        "evidenceUrl": "https://supplier.example/robots.txt",
        "robotsText": ALLOW_ALL_ROBOTS,
        "productUrls": ["https://supplier.example/products/planner"],
    }


class FakeFetcher:
    def __init__(self, observations: list[ProductObservation]) -> None:
        self.observations = observations

    def iter_observations(self, seed: DomainSeed):
        yield from self.observations


def test_load_seeds_parses_explicitly_approved_entries(tmp_path: Path) -> None:
    seeds_path = write_seeds(tmp_path / "crawl-seeds.json", [valid_seed_entry()])

    seeds = load_seeds(seeds_path)

    assert seeds == [
        DomainSeed(
            origin="https://supplier.example",
            access_review_approved=True,  # Direct crawl mode
            source="human-approved supplier list",
            evidence_url="https://supplier.example/robots.txt",
            robots_text=ALLOW_ALL_ROBOTS,
            product_urls=("https://supplier.example/products/planner",),
        )
    ]


def test_load_seeds_rejects_entries_without_required_fields(tmp_path: Path) -> None:
    entry = valid_seed_entry()
    del entry["evidenceUrl"]
    seeds_path = write_seeds(tmp_path / "crawl-seeds.json", [entry])

    with pytest.raises(SeedValidationError, match="evidenceUrl"):
        load_seeds(seeds_path)


def test_load_seeds_rejects_non_http_origins_and_non_list_documents(tmp_path: Path) -> None:
    entry = valid_seed_entry()
    entry["origin"] = "ftp://supplier.example"
    with pytest.raises(SeedValidationError, match="origin"):
        load_seeds(write_seeds(tmp_path / "bad-origin.json", [entry]))

    with pytest.raises(SeedValidationError, match="list"):
        load_seeds(write_seeds(tmp_path / "not-a-list.json", {"origin": "x"}))


def test_main_requires_explicit_seeds_and_output_arguments() -> None:
    with pytest.raises(SystemExit):
        main([])


def test_main_fails_cleanly_when_the_seed_file_is_missing(tmp_path: Path, capsys) -> None:
    exit_code = main(
        ["--seeds", str(tmp_path / "missing.json"), "--output", str(tmp_path)]
    )

    assert exit_code == 2
    assert "seed" in capsys.readouterr().err.lower()


def test_main_runs_offline_and_writes_only_private_artifacts(tmp_path: Path, capsys) -> None:
    seeds_path = write_seeds(tmp_path / "crawl-seeds.json", [valid_seed_entry()])
    url = "https://supplier.example/products/planner"
    fetcher = FakeFetcher(
        [
            ProductObservation(
                source_url=url,
                status=CrawlStatus.FETCHED,
                reasons=(),
                category=FieldValue("teacher-planners", Provenance.OBSERVED, url),
                complete=True,
                accepted_image_count=3,
            )
        ]
    )

    exit_code = main(
        ["--seeds", str(seeds_path), "--output", str(tmp_path)],
        fetcher=fetcher,
        sleep=lambda seconds: None,
    )

    captured = capsys.readouterr()
    assert exit_code == 0
    assert (tmp_path / "crawl-report.json").exists()
    assert (tmp_path / "crawl-observations.jsonl").exists()
    assert "human review" in captured.out.lower()
    assert "unverified" in captured.out.lower()


def test_main_caps_requested_limits_at_the_policy_maximums(tmp_path: Path) -> None:
    seeds_path = write_seeds(tmp_path / "crawl-seeds.json", [valid_seed_entry()])

    exit_code = main(
        [
            "--seeds",
            str(seeds_path),
            "--output",
            str(tmp_path),
            "--max-pages",
            "999999",
            "--max-domains",
            "999",
        ],
        fetcher=FakeFetcher([]),
        sleep=lambda seconds: None,
    )

    assert exit_code == 0
    report = json.loads((tmp_path / "crawl-report.json").read_text(encoding="utf-8"))
    assert report["limits"]["max_product_pages"] <= 5000
    assert report["limits"]["max_domains"] <= 50
    assert report["limits"]["max_active_domains"] <= 8
