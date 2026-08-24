from __future__ import annotations

from dataclasses import dataclass
from math import isfinite

from .models import FieldValue, ProductObservation, ProductVariant, Provenance


LAUNCH_CATEGORIES = {
    "teacher-planners",
    "classroom-labels",
    "dry-erase-tools",
    "classroom-organization",
    "bulletin-board-kits",
}

ADULT_EDUCATOR_AUDIENCES = {
    "teachers",
    "teacher",
    "educators",
    "educator",
    "classroom teachers",
    "school administrators",
    "school staff",
}

MIN_LAUNCH_PRICE = 9.99
MAX_LAUNCH_PRICE = 79.99


@dataclass(frozen=True)
class CompletenessResult:
    reasons: tuple[str, ...]

    @property
    def complete(self) -> bool:
        return not self.reasons


def evaluate_completeness(product: ProductObservation) -> CompletenessResult:
    """Return publish-blocking reasons without inventing a missing supplier fact."""
    reasons: list[str] = []
    if product.title is None:
        reasons.append("missing-title")
    if product.brand is None:
        reasons.append("missing-brand")
    if not any((product.sku, product.mpn, product.gtin, product.upc)):
        reasons.append("missing-identifier")
    if not product.specifications:
        reasons.append("missing-specification")
    if product.price is None:
        reasons.append("missing-price")
    elif not _is_positive_finite_price(product.price.value):
        reasons.append("invalid-price")
    elif not MIN_LAUNCH_PRICE <= float(product.price.value) <= MAX_LAUNCH_PRICE:
        reasons.append("price-outside-launch-range")
    if product.currency is None:
        reasons.append("missing-currency")
    if product.category is None or product.category.value not in LAUNCH_CATEGORIES:
        reasons.append("unknown-category")
    if product.audience is None or str(product.audience.value).lower() not in ADULT_EDUCATOR_AUDIENCES:
        reasons.append("unknown-audience")
    if any(field.provenance is Provenance.GENERATED for field in _supplier_fields(product)):
        reasons.append("generated-supplier-fact")
    return CompletenessResult(tuple(reasons))


def _is_positive_finite_price(value: object) -> bool:
    if isinstance(value, bool):
        return False
    try:
        price = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return False
    return isfinite(price) and price > 0


def _supplier_fields(product: ProductObservation) -> tuple[FieldValue, ...]:
    fields = [
        product.title,
        product.brand,
        product.sku,
        product.mpn,
        product.gtin,
        product.upc,
        product.price,
        product.currency,
        product.category,
        product.audience,
        *product.specifications.values(),
    ]
    for variant in product.variants:
        fields.extend(_variant_fields(variant))
    return tuple(field for field in fields if field is not None)


def _variant_fields(variant: ProductVariant) -> tuple[FieldValue | None, ...]:
    return (
        variant.title,
        variant.sku,
        variant.mpn,
        variant.gtin,
        variant.upc,
        *variant.attributes.values(),
    )
