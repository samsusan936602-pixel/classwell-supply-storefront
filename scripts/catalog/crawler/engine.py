"""Bounded, fail-closed crawl orchestration with private reporting only.

The engine walks the required boundary:

``discover -> access-check -> fetch -> parse -> normalize -> deduplicate ->
image-audit -> product-audit -> candidate export -> human review -> publish``

Discovery input is an explicit, human-approved seed list.  Every new domain is
re-checked against robots and human access approval before any fetch.  Parsing,
normalization, and image auditing are owned by the injected fetcher; the engine
enforces run limits, per-domain pacing, deduplication, category quotas, and the
final product audit, then exports private candidates for human review.  It
never calls the TypeScript publish step and never writes the public catalog.
"""

from __future__ import annotations

import json
import os
import tempfile
import time
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Protocol

from .access import AccessDecision, decide_access
from .models import CrawlStatus, ProductObservation, RunLimits
from .storage import CrawlStore, _json_value

CATEGORY_QUOTA = 20
LAUNCH_CATEGORIES = (
    "teacher-planners",
    "classroom-labels",
    "dry-erase-tools",
    "classroom-organization",
    "bulletin-board-kits",
)
_REPORT_NAME = "crawl-report.json"
_OBSERVATIONS_NAME = "crawl-observations.jsonl"


@dataclass(frozen=True)
class DomainSeed:
    """One explicitly approved crawl origin plus its access evidence."""

    origin: str
    access_review_approved: bool = False
    source: str = ""
    evidence_url: str = ""
    robots_text: str | None = None
    product_urls: tuple[str, ...] = ()


class ObservationFetcher(Protocol):
    def iter_observations(self, seed: DomainSeed) -> Iterator[ProductObservation]: ...


@dataclass(frozen=True)
class CrawlReport:
    generated_at: str
    seed_count: int
    processed_domains: int
    active_domain_peak: int
    total_observations: int
    fetched_product_pages: int
    category_counts: dict[str, int]
    shortfalls: dict[str, int]
    rejection_summary: dict[str, int]
    blocked_domains: dict[str, str]
    duplicate_count: int
    limits: RunLimits = field(default_factory=RunLimits)


class CrawlEngine:
    def __init__(
        self,
        store_path: Path,
        fetcher: ObservationFetcher,
        limits: RunLimits | None = None,
        sleep: Callable[[float], None] = time.sleep,
        access_gate: Callable[[DomainSeed], AccessDecision] | None = None,
        now: Callable[[], str] | None = None,
    ) -> None:
        self._store_path = store_path
        self._fetcher = fetcher
        self._limits = limits or RunLimits()
        self._sleep = sleep
        self.access_gate = access_gate or _default_access_gate
        self._now = now or _utc_now_iso

    def run(self, seeds: list[DomainSeed], output_dir: Path | None = None) -> CrawlReport:
        destination = output_dir if output_dir is not None else self._store_path.parent
        _refuse_public_destinations(destination)

        limits = self._limits
        store = CrawlStore(self._store_path)
        observations: list[ProductObservation] = []
        category_counts: dict[str, int] = {category: 0 for category in LAUNCH_CATEGORIES}
        # Resume: completed candidates persisted by earlier runs keep their
        # quota slots so a restarted crawl never double-counts a category.
        for category, count in store.counted_by_category().items():
            if category in category_counts:
                category_counts[category] = count
        rejection_summary: dict[str, int] = {}
        blocked_domains: dict[str, str] = {}
        seen_candidate_keys: set[str] = set()
        processed_domains = 0
        active_domains: set[str] = set()
        active_domain_peak = 0
        total_observations = 0
        fetched_product_pages = 0
        duplicate_count = 0

        def record(observation: ProductObservation) -> None:
            observations.append(observation)
            for reason in observation.reasons:
                rejection_summary[reason] = rejection_summary.get(reason, 0) + 1

        for seed in seeds:
            if total_observations >= limits.max_product_pages:
                blocked_domains[seed.origin] = "page-limit-reached"
                continue
            if processed_domains >= limits.max_domains:
                blocked_domains[seed.origin] = "domain-limit-reached"
                continue
            if all(count >= CATEGORY_QUOTA for count in category_counts.values()):
                blocked_domains[seed.origin] = "category-quotas-filled"
                continue

            # access-check runs again for every new domain, before any fetch.
            decision = self.access_gate(seed)
            if decision is not AccessDecision.ALLOWED:
                blocked_domains[seed.origin] = decision.value
                blocked = ProductObservation.minimum_rejected(seed.origin, decision.value)
                store.enqueue(seed.origin, "domain")
                store.mark_rejected(seed.origin, decision.value)
                record(blocked)
                continue

            processed_domains += 1
            if len(active_domains) >= limits.max_active_domains:
                blocked_domains[seed.origin] = "active-domain-limit-reached"
                continue
            active_domains.add(seed.origin)
            active_domain_peak = max(active_domain_peak, len(active_domains))
            try:
                first_request = True
                for observation in self._fetcher.iter_observations(seed):
                    if total_observations >= limits.max_product_pages:
                        break
                    if not first_request:
                        # One request at a time per domain, at least one second apart.
                        self._sleep(max(limits.min_request_interval_seconds, 1.0))
                    first_request = False
                    total_observations += 1
                    if store.status_for(observation.source_url) is not None:
                        # Resume: this URL already has a persisted outcome.
                        audited = _rejected_copy(observation, "already-processed")
                    else:
                        audited = self._audit(
                            observation,
                            category_counts,
                            seen_candidate_keys,
                        )
                        store.record_result(
                            observation.source_url,
                            _category_name(observation),
                            audited.status,
                            audited.reasons,
                        )
                    if audited.status is CrawlStatus.REJECTED and "duplicate-candidate" in audited.reasons:
                        duplicate_count += 1
                    if audited.complete and audited.status is CrawlStatus.FETCHED:
                        fetched_product_pages += 1
                    record(audited)
            finally:
                active_domains.discard(seed.origin)

        shortfalls = {
            category: CATEGORY_QUOTA - count
            for category, count in category_counts.items()
            if count < CATEGORY_QUOTA
        }
        report = CrawlReport(
            generated_at=self._now(),
            seed_count=len(seeds),
            processed_domains=processed_domains,
            active_domain_peak=active_domain_peak,
            total_observations=total_observations,
            fetched_product_pages=fetched_product_pages,
            category_counts=category_counts,
            shortfalls=shortfalls,
            rejection_summary=rejection_summary,
            blocked_domains=blocked_domains,
            duplicate_count=duplicate_count,
            limits=limits,
        )
        _write_json_atomically(destination / _REPORT_NAME, _json_value(report))
        _write_jsonl_atomically(destination / _OBSERVATIONS_NAME, observations)
        return report

    def _audit(
        self,
        observation: ProductObservation,
        category_counts: dict[str, int],
        seen_candidate_keys: set[str],
    ) -> ProductObservation:
        """Deduplicate, image-audit, and product-audit one observation."""
        if not observation.complete or observation.status is not CrawlStatus.FETCHED:
            return observation

        category = observation.category.value if observation.category is not None else None
        if not isinstance(category, str) or category not in category_counts:
            return _rejected_copy(observation, "unknown-category")

        key = _candidate_key(observation)
        if key in seen_candidate_keys:
            return _rejected_copy(observation, "duplicate-candidate")

        if observation.accepted_image_count < self._limits.min_images_per_candidate:
            return _rejected_copy(observation, "insufficient-accepted-images")

        if category_counts[category] >= CATEGORY_QUOTA:
            return _rejected_copy(observation, "category-quota-reached")

        seen_candidate_keys.add(key)
        category_counts[category] += 1
        return observation


def _default_access_gate(seed: DomainSeed) -> AccessDecision:
    """Offline, fail-closed gate: approval plus explicit robots evidence."""
    if not seed.access_review_approved:
        return AccessDecision.ACCESS_NOT_APPROVED
    if seed.robots_text is None:
        return AccessDecision.ROBOTS_UNKNOWN
    return decide_access(
        robots_text=seed.robots_text,
        url=f"{seed.origin.rstrip('/')}/",
        access_review_approved=seed.access_review_approved,
    )


def _candidate_key(observation: ProductObservation) -> str:
    for identifier in (observation.sku, observation.mpn, observation.gtin, observation.upc):
        if identifier is not None and identifier.value is not None:
            return f"identifier:{str(identifier.value).strip().lower()}"
    return f"source:{observation.source_url}"


def _category_name(observation: ProductObservation) -> str:
    if observation.category is not None and isinstance(observation.category.value, str):
        return observation.category.value
    return "unknown"


def _rejected_copy(observation: ProductObservation, reason: str) -> ProductObservation:
    from dataclasses import replace

    return replace(
        observation,
        status=CrawlStatus.REJECTED,
        reasons=(*observation.reasons, reason),
        complete=False,
    )


def _refuse_public_destinations(destination: Path) -> None:
    parts = {part.lower() for part in destination.resolve().parts}
    if "src" in parts or "public" in parts:
        raise ValueError(
            "crawl reports are private candidate artifacts; refusing to write inside src/ or public/"
        )


def _utc_now_iso() -> str:
    from datetime import datetime, timezone

    return datetime.now(timezone.utc).isoformat()


def _write_json_atomically(destination: Path, payload: object) -> None:
    body = json.dumps(payload, indent=2, sort_keys=True, allow_nan=False) + "\n"
    _write_text_atomically(destination, body)


def _write_jsonl_atomically(destination: Path, observations: list[ProductObservation]) -> None:
    """Append this run's observation events while preserving earlier runs."""
    previous = destination.read_text(encoding="utf-8") if destination.exists() else ""
    lines = [
        json.dumps(_json_value(observation), sort_keys=True, allow_nan=False)
        for observation in observations
    ]
    _write_text_atomically(destination, previous + "".join(f"{line}\n" for line in lines))


def _write_text_atomically(destination: Path, body: str) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="\n",
            dir=destination.parent,
            prefix=f"{destination.name}.",
            suffix=".tmp",
            delete=False,
        ) as temporary:
            temporary_path = Path(temporary.name)
            temporary.write(body)
            temporary.flush()
            os.fsync(temporary.fileno())
        temporary_path.replace(destination)
    finally:
        if temporary_path is not None and temporary_path.exists():
            temporary_path.unlink()
