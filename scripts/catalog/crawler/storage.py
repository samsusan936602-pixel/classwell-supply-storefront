from __future__ import annotations

import json
import os
import sqlite3
import tempfile
from contextlib import contextmanager
from dataclasses import fields, is_dataclass
from enum import Enum
from pathlib import Path
from typing import Any, Callable, Iterator

from .models import CrawlStatus, ProductObservation


class CrawlStore:
    def __init__(
        self,
        database_path: Path,
        connection_factory: Callable[[Path], sqlite3.Connection] | None = None,
        replace_file: Callable[[Path, Path], None] | None = None,
    ) -> None:
        self._database_path = database_path
        self._connection_factory = connection_factory or _open_connection
        self._replace_file = replace_file or _replace_file
        self._database_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connection() as connection:
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS urls (
                    url TEXT PRIMARY KEY,
                    category TEXT NOT NULL,
                    status TEXT NOT NULL,
                    reasons_json TEXT NOT NULL
                )
                """
            )

    def enqueue(self, url: str, category: str) -> None:
        with self._connection() as connection:
            connection.execute(
                """
                INSERT OR IGNORE INTO urls (url, category, status, reasons_json)
                VALUES (?, ?, ?, ?)
                """,
                (url, category, CrawlStatus.QUEUED.value, "[]"),
            )

    def mark_rejected(self, url: str, reason: str) -> None:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT reasons_json FROM urls WHERE url = ?", (url,)
            ).fetchone()
            if row is None:
                raise KeyError(f"URL is not queued: {url}")
            reasons = json.loads(row[0])
            reasons.append(reason)
            connection.execute(
                "UPDATE urls SET status = ?, reasons_json = ? WHERE url = ?",
                (CrawlStatus.REJECTED.value, json.dumps(reasons), url),
            )

    def next_pending_url(self) -> str | None:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT url FROM urls WHERE status = ? ORDER BY rowid LIMIT 1",
                (CrawlStatus.QUEUED.value,),
            ).fetchone()
        return None if row is None else str(row[0])

    def claim_next_pending_url(self) -> str | None:
        with self._connection(immediate=True) as connection:
            row = connection.execute(
                "SELECT url FROM urls WHERE status = ? ORDER BY rowid LIMIT 1",
                (CrawlStatus.QUEUED.value,),
            ).fetchone()
            if row is None:
                return None
            url = str(row[0])
            result = connection.execute(
                "UPDATE urls SET status = ? WHERE url = ? AND status = ?",
                (CrawlStatus.FETCHED.value, url, CrawlStatus.QUEUED.value),
            )
            return url if result.rowcount == 1 else None

    def record_result(self, url: str, category: str, status: CrawlStatus, reasons: tuple[str, ...]) -> None:
        """Persist one URL's final crawl outcome for resumable runs."""
        with self._connection() as connection:
            connection.execute(
                """
                INSERT OR REPLACE INTO urls (url, category, status, reasons_json)
                VALUES (?, ?, ?, ?)
                """,
                (url, category, status.value, json.dumps(list(reasons))),
            )

    def counted_by_category(self) -> dict[str, int]:
        """Return completed-candidate counts per category from previous runs."""
        with self._connection() as connection:
            rows = connection.execute(
                "SELECT category, COUNT(*) FROM urls WHERE status = ? GROUP BY category",
                (CrawlStatus.FETCHED.value,),
            ).fetchall()
        return {str(row[0]): int(row[1]) for row in rows}

    def status_for(self, url: str) -> CrawlStatus | None:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT status FROM urls WHERE url = ?", (url,)
            ).fetchone()
        return None if row is None else CrawlStatus(row[0])

    def reasons_for(self, url: str) -> list[str]:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT reasons_json FROM urls WHERE url = ?", (url,)
            ).fetchone()
        return [] if row is None else list(json.loads(row[0]))

    def append_observation(self, destination: Path, observation: ProductObservation) -> None:
        """Append from the engine's single writer; cross-process serialization is not provided."""
        destination.parent.mkdir(parents=True, exist_ok=True)
        previous = destination.read_bytes() if destination.exists() else b""
        line = (
            json.dumps(_json_value(observation), sort_keys=True, allow_nan=False).encode("utf-8")
            + b"\n"
        )
        temporary_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="wb",
                dir=destination.parent,
                prefix=f"{destination.name}.",
                suffix=".tmp",
                delete=False,
            ) as temporary:
                temporary_path = Path(temporary.name)
                temporary.write(previous)
                temporary.write(line)
                temporary.flush()
                os.fsync(temporary.fileno())
            self._replace_file(temporary_path, destination)
        finally:
            if temporary_path is not None and temporary_path.exists():
                temporary_path.unlink()

    @contextmanager
    def _connection(self, immediate: bool = False) -> Iterator[sqlite3.Connection]:
        connection = self._connection_factory(self._database_path)
        try:
            connection.execute("PRAGMA busy_timeout = 5000")
            if immediate:
                connection.execute("BEGIN IMMEDIATE")
            yield connection
            connection.commit()
        except BaseException:
            connection.rollback()
            raise
        finally:
            connection.close()


def _open_connection(database_path: Path) -> sqlite3.Connection:
    return sqlite3.connect(database_path)


def _replace_file(source: Path, destination: Path) -> None:
    source.replace(destination)


def _json_value(value: Any) -> Any:
    if isinstance(value, Enum):
        return value.value
    if is_dataclass(value):
        return {field.name: _json_value(getattr(value, field.name)) for field in fields(value)}
    if isinstance(value, dict):
        return {str(key): _json_value(item) for key, item in value.items()}
    if isinstance(value, (tuple, list)):
        return [_json_value(item) for item in value]
    return value
