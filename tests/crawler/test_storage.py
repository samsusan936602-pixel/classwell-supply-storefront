import json
import sqlite3
from pathlib import Path

import pytest

from scripts.catalog.crawler.models import (
    CrawlStatus,
    FieldValue,
    ProductObservation,
    Provenance,
)
from scripts.catalog.crawler.storage import CrawlStore


def test_store_resumes_pending_urls_and_retains_rejection_reason(tmp_path: Path) -> None:
    store = CrawlStore(tmp_path / "crawler.sqlite3")
    url = "https://supplier.example/products/planner"
    store.enqueue(url, "teacher-planners")
    store.mark_rejected(url, "missing-specification")

    assert store.next_pending_url() is None
    assert store.status_for(url) == CrawlStatus.REJECTED
    assert store.reasons_for(url) == ["missing-specification"]


def test_store_writes_jsonl_observations_atomically(tmp_path: Path) -> None:
    store = CrawlStore(tmp_path / "crawler.sqlite3")
    observation = ProductObservation.minimum_rejected(
        source_url="https://supplier.example/products/blocked",
        reason="robots-disallowed",
    )
    destination = tmp_path / "crawl-observations.jsonl"

    store.append_observation(destination, observation)

    assert destination.read_text(encoding="utf-8").count("robots-disallowed") == 1
    assert not list(tmp_path.glob("crawl-observations.jsonl.*.tmp"))


def test_store_closes_each_connection_after_an_operation(tmp_path: Path) -> None:
    connections: list[TrackingConnection] = []

    def connection_factory(path: Path) -> TrackingConnection:
        connection = sqlite3.connect(path, factory=TrackingConnection)
        connections.append(connection)
        return connection

    store = CrawlStore(tmp_path / "crawler.sqlite3", connection_factory=connection_factory)
    store.enqueue("https://supplier.example/products/pencil", "pencils")

    assert connections
    assert all(connection.closed for connection in connections)


def test_store_claims_a_pending_url_once_across_store_instances(tmp_path: Path) -> None:
    database_path = tmp_path / "crawler.sqlite3"
    first_store = CrawlStore(database_path)
    second_store = CrawlStore(database_path)
    url = "https://supplier.example/products/eraser"
    first_store.enqueue(url, "erasers")

    assert first_store.claim_next_pending_url() == url
    assert second_store.claim_next_pending_url() is None
    assert first_store.status_for(url) == CrawlStatus.FETCHED


def test_append_preserves_existing_jsonl_on_replace_or_nan_failure(tmp_path: Path) -> None:
    def failed_replace(source: Path, destination: Path) -> None:
        raise OSError("simulated replace failure")

    destination = tmp_path / "crawl-observations.jsonl"
    destination.write_text('{"existing":true}\n', encoding="utf-8")
    store = CrawlStore(
        tmp_path / "crawler.sqlite3",
        replace_file=failed_replace,
    )
    valid = ProductObservation(
        source_url="https://supplier.example/products/folder",
        status=CrawlStatus.REJECTED,
        reasons=("media-rights-unverified",),
        title=FieldValue(
            value="Folder",
            provenance=Provenance.OBSERVED,
            source_url="https://supplier.example/products/folder",
        ),
    )

    with pytest.raises(OSError, match="simulated replace failure"):
        store.append_observation(destination, valid)

    assert destination.read_text(encoding="utf-8") == '{"existing":true}\n'
    assert not list(tmp_path.glob("crawl-observations.jsonl.*.tmp"))

    nested_store = CrawlStore(tmp_path / "nested.sqlite3")
    nested_store.append_observation(destination, valid)
    payload = json.loads(destination.read_text(encoding="utf-8").splitlines()[-1])
    assert payload["title"]["provenance"] == "observed"

    unchanged = destination.read_text(encoding="utf-8")
    invalid = ProductObservation(
        source_url="https://supplier.example/products/invalid",
        status=CrawlStatus.REJECTED,
        reasons=("invalid-price",),
        title=FieldValue(
            value=float("nan"),
            provenance=Provenance.OBSERVED,
            source_url="https://supplier.example/products/invalid",
        ),
    )
    with pytest.raises(ValueError):
        nested_store.append_observation(destination, invalid)

    assert destination.read_text(encoding="utf-8") == unchanged


class TrackingConnection(sqlite3.Connection):
    closed = False

    def close(self) -> None:
        self.closed = True
        super().close()
