import importlib
import json
from importlib import metadata
from pathlib import Path

from scripts.catalog.crawler.models import Provenance, RunLimits


def test_default_limits_preserve_polite_private_crawling() -> None:
    limits = RunLimits()

    assert limits.max_domains == 50
    assert limits.max_product_pages == 5_000
    assert limits.max_active_domains == 8
    assert limits.max_images_per_product == 4
    assert limits.min_images_per_candidate == 3
    assert limits.min_request_interval_seconds == 1.0
    assert Provenance.OBSERVED.value == "observed"


def test_crawler_dependencies_import_in_the_python_environment() -> None:
    for package in ("httpx", "selectolax", "PIL", "imagehash"):
        assert importlib.import_module(package) is not None


def test_crawler_dependency_versions_match_private_lockfile() -> None:
    expected_versions = {
        "httpx": "0.28.1",
        "selectolax": "0.4.10",
        "Pillow": "12.3.0",
        "ImageHash": "4.3.2",
        "pytest": "8.3.5",
    }
    lockfile = Path("requirements-crawler.txt").read_text(encoding="utf-8")

    for distribution, version in expected_versions.items():
        assert f"{distribution}=={version}" in lockfile
        assert metadata.version(distribution) == version


def test_package_exposes_private_crawler_commands() -> None:
    scripts = json.loads(Path("package.json").read_text(encoding="utf-8"))["scripts"]

    assert scripts["catalog:crawl"] == "py -m scripts.catalog.crawler.cli"
    assert "test:crawler" in scripts
    assert "catalog:crawl" not in scripts["verify"]


def test_gitignore_covers_sqlite_sidecar_files() -> None:
    ignored_patterns = Path(".gitignore").read_text(encoding="utf-8")

    assert "data/candidates/crawler.sqlite3*" in ignored_patterns
