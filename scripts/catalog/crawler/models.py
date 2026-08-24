from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum


class Provenance(StrEnum):
    OBSERVED = "observed"
    NORMALIZED = "normalized"
    DERIVED = "derived"
    GENERATED = "generated"


class CrawlStatus(StrEnum):
    QUEUED = "queued"
    FETCHED = "fetched"
    REJECTED = "rejected"


@dataclass(frozen=True)
class FieldValue:
    value: str | int | float | bool | None
    provenance: Provenance
    source_url: str


@dataclass(frozen=True)
class ProductVariant:
    title: FieldValue | None = None
    sku: FieldValue | None = None
    mpn: FieldValue | None = None
    gtin: FieldValue | None = None
    upc: FieldValue | None = None
    attributes: dict[str, FieldValue] = field(default_factory=dict)


@dataclass(frozen=True)
class ProductObservation:
    source_url: str
    status: CrawlStatus
    reasons: tuple[str, ...]
    category: FieldValue | None = None
    complete: bool = False
    title: FieldValue | None = None
    brand: FieldValue | None = None
    sku: FieldValue | None = None
    mpn: FieldValue | None = None
    gtin: FieldValue | None = None
    upc: FieldValue | None = None
    price: FieldValue | None = None
    currency: FieldValue | None = None
    audience: FieldValue | None = None
    candidate_id: FieldValue | None = None
    specifications: dict[str, FieldValue] = field(default_factory=dict)
    variants: tuple[ProductVariant, ...] = ()
    image_urls: tuple[str, ...] = ()
    accepted_image_count: int = 0

    @classmethod
    def minimum_rejected(cls, source_url: str, reason: str) -> "ProductObservation":
        return cls(
            source_url=source_url,
            status=CrawlStatus.REJECTED,
            reasons=(reason,),
        )


@dataclass(frozen=True)
class RunLimits:
    max_domains: int = 50
    max_product_pages: int = 5_000
    max_active_domains: int = 8
    max_images_per_product: int = 4
    min_images_per_candidate: int = 3
    min_request_interval_seconds: float = 1.0
    max_retries: int = 2
    max_image_bytes: int = 6 * 1024 * 1024
