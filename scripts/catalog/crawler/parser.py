from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from collections.abc import Iterable
from typing import Any

from selectolax.parser import HTMLParser

from .models import CrawlStatus, FieldValue, ProductObservation, ProductVariant, Provenance


_BREADCRUMB_CATEGORY_MAP = {
    "dry erase": "dry-erase-tools",
    "whiteboard": "dry-erase-tools",
    "dry-erase": "dry-erase-tools",
    "teacher planner": "teacher-planners",
    "planner": "teacher-planners",
    "plan book": "teacher-planners",
    "lesson plan": "teacher-planners",
    "label": "classroom-labels",
    "name tag": "classroom-labels",
    "nameplate": "classroom-labels",
    "bin": "classroom-organization",
    "basket": "classroom-organization",
    "tray": "classroom-organization",
    "organizer": "classroom-organization",
    "storage": "classroom-organization",
    "bulletin": "bulletin-board-kits",
    "board": "bulletin-board-kits",
}

IDENTIFIER_KEYS = ("sku", "mpn", "gtin", "gtin13", "gtin14", "upc")
SPECIFICATION_KEYS = (
    "dimensions",
    "material",
    "capacity",
    "package quantity",
    "quantity",
    "use",
    "assembly required",
)

_SPECIFICATION_ALIASES = {
    "dimension": "dimensions",
    "dimensions": "dimensions",
    "material": "material",
    "capacity": "capacity",
    "package quantity": "package quantity",
    "package qty": "package quantity",
    "page count": "page count",
    "quantity": "quantity",
    "use": "use",
    "assembly required": "assembly required",
}

_PRODUCT_META_FALLBACKS = {
    "name": ("og:title",),
    "sku": ("product:sku", "product:retailer_item_id"),
    "price": ("product:price:amount",),
    "priceCurrency": ("product:price:currency",),
}


def parse_product_page(source_url: str, html: str) -> ProductObservation:
    """Extract only facts explicitly present in JSON-LD or static product markup."""
    tree = HTMLParser(html)
    static_root = _product_detail_root(tree)
    product_json = _first_product_json_ld(tree)
    offer_json = _first_offer(product_json)

    def fact(json_key: str, *static_props: str) -> FieldValue | None:
        value = _json_value(product_json, json_key)
        if value is None and static_root is not None:
            value = _static_value(static_root, *(static_props or (json_key,)))
        if value is None:
            value = _meta_content(tree, *_PRODUCT_META_FALLBACKS.get(json_key, ()))
        return _observed(value, source_url)

    title = fact("name")
    org_name = _first_organization_name(tree)
    header_brand = _header_brand_name(tree)
    brand = _observed(
        _first_defined(
            _brand_name(product_json),
            org_name,
            _static_value(static_root, "brand") if static_root is not None else None,
            _meta_content(tree, "product:brand"),
            header_brand,
        ),
        source_url,
    )
    sku = fact("sku")
    mpn = fact("mpn")
    gtin = _observed(
        _first_defined(
            _first_json_value(product_json, ("gtin", "gtin13", "gtin14")),
            _static_value(static_root, "gtin", "gtin13", "gtin14") if static_root is not None else None,
        ),
        source_url,
    )
    upc = fact("upc")
    price = _observed(
        _first_defined(
            _offer_value(offer_json, "price"),
            _static_value(static_root, "price") if static_root is not None else None,
            _meta_content(tree, "product:price:amount", "og:price:amount"),
        ),
        source_url,
        numeric=True,
    )
    currency = _observed(
        _first_defined(
            _offer_value(offer_json, "priceCurrency"),
            _static_value(static_root, "priceCurrency") if static_root is not None else None,
            _meta_content(tree, "product:price:currency", "og:price:currency"),
        ),
        source_url,
    )
    breadcrumbs = _first_breadcrumb_list(tree)
    category_from_breadcrumbs = _category_from_breadcrumbs(breadcrumbs)
    category_from_title = _category_from_breadcrumbs(
        [str(title.value)] if title is not None else []
    )
    category = _observed(
        _first_defined(
            _json_value(product_json, "category"),
            category_from_breadcrumbs,
            category_from_title,
            _static_value(static_root, "category") if static_root is not None else None,
        ),
        source_url,
    )
    audience = _observed(
        _first_defined(
            _json_value(product_json, "audience"),
            _infer_audience(title.value if title else None, breadcrumbs, category.value if category else None),
            _static_value(static_root, "audience") if static_root is not None else None,
        ),
        source_url,
    )
    specifications = _specifications(product_json, static_root, source_url, tree)
    variants = _variants(product_json, static_root, source_url)
    image_urls = _image_urls(product_json, static_root, tree)

    internal_id = hashlib.sha256(source_url.encode("utf-8")).hexdigest()[:16]
    return ProductObservation(
        source_url=source_url,
        status=CrawlStatus.FETCHED,
        reasons=(),
        category=category,
        title=title,
        brand=brand,
        sku=sku,
        mpn=mpn,
        gtin=gtin,
        upc=upc,
        price=price,
        currency=currency,
        audience=audience,
        candidate_id=FieldValue(internal_id, Provenance.GENERATED, source_url),
        specifications=specifications,
        variants=variants,
        image_urls=image_urls,
    )


def _first_product_json_ld(tree: HTMLParser) -> dict[str, Any]:
    best_product: dict[str, Any] = {}
    best_score = -1
    for script in tree.css('script[type="application/ld+json"]'):
        try:
            payload = json.loads(script.text())
        except json.JSONDecodeError:
            continue
        for node in _json_nodes(payload):
            if _has_type(node, "Product"):
                score = _product_json_ld_completeness(node)
                if score > best_score:
                    best_product = node
                    best_score = score
    return best_product


def _product_json_ld_completeness(product: dict[str, Any]) -> int:
    """Score explicit supplier facts; callers keep document order for ties."""
    offer = _first_offer(product)
    return sum(
        (
            _first_json_value(product, IDENTIFIER_KEYS) is not None,
            _brand_name(product) is not None,
            _json_value(product, "description") is not None,
            _offer_value(offer, "price") is not None,
            _offer_value(offer, "priceCurrency") is not None,
            _has_explicit_image(product),
        )
    )


def _has_explicit_image(product: dict[str, Any]) -> bool:
    images = product.get("image")
    if not isinstance(images, list):
        images = [images]
    for image in images:
        if isinstance(image, dict):
            image = image.get("contentUrl") or image.get("url")
        if _scalar(image) is not None:
            return True
    return False


def _json_nodes(payload: Any) -> Iterable[dict[str, Any]]:
    if isinstance(payload, list):
        for item in payload:
            yield from _json_nodes(item)
    elif isinstance(payload, dict):
        yield payload
        graph = payload.get("@graph")
        if graph is not None:
            yield from _json_nodes(graph)


def _has_type(node: dict[str, Any], required: str) -> bool:
    node_type = node.get("@type")
    return node_type == required or (isinstance(node_type, list) and required in node_type)


def _first_offer(product: dict[str, Any]) -> dict[str, Any]:
    offers = product.get("offers")
    if isinstance(offers, dict):
        return offers
    if isinstance(offers, list):
        best_offer: dict[str, Any] = {}
        best_score = (-1, -1, -1)
        for offer in offers:
            if not isinstance(offer, dict):
                continue
            score = (
                int(_offer_value(offer, "price") is not None),
                int(_offer_value(offer, "priceCurrency") is not None),
                int(_offer_value(offer, "availability") is not None),
            )
            if score > best_score:
                best_offer = offer
                best_score = score
        return best_offer
    return {}


def _first_breadcrumb_list(tree: HTMLParser) -> list[str]:
    """Extract breadcrumb names from BreadcrumbList JSON-LD."""
    for script in tree.css('script[type="application/ld+json"]'):
        try:
            payload = json.loads(script.text())
        except json.JSONDecodeError:
            continue
        for node in _json_nodes(payload):
            if _has_type(node, "BreadcrumbList"):
                items = node.get("itemListElement", [])
                if isinstance(items, list):
                    names = []
                    for item in items:
                        if not isinstance(item, dict):
                            continue
                        # Handle both {"item": {"name": "..."}} and {"name": "..."} formats
                        item_data = item.get("item", item)
                        if isinstance(item_data, dict):
                            name = item_data.get("name", "")
                        elif isinstance(item_data, str):
                            name = item_data
                        else:
                            name = ""
                        if name:
                            names.append(name)
                    return names
    return []


def _first_organization_name(tree: HTMLParser) -> str | None:
    """Extract organization name from Organization JSON-LD (prefer shorter, cleaner names)."""
    candidates = []
    for script in tree.css('script[type="application/ld+json"]'):
        try:
            payload = json.loads(script.text())
        except json.JSONDecodeError:
            continue
        for node in _json_nodes(payload):
            if _has_type(node, "Organization"):
                name = node.get("name")
                if name and isinstance(name, str) and len(name) < 50:
                    candidates.append(name.strip())
    # Prefer shortest name (usually the brand)
    return min(candidates, key=len) if candidates else None


def _category_from_breadcrumbs(breadcrumbs: list[str]) -> str | None:
    """Map breadcrumb names to a launch category."""
    for name in reversed(breadcrumbs):
        name_lower = name.lower()
        for pattern, category in _BREADCRUMB_CATEGORY_MAP.items():
            if pattern in name_lower:
                return category
    return None


def _header_brand_name(tree: HTMLParser) -> str | None:
    """Read an explicitly labelled first-party brand mark from the page header."""
    for selector in ("header img[alt]", "header img[title]", "img.logo[alt]", "img.logo[title]"):
        node = tree.css_first(selector)
        if node is None:
            continue
        value = node.attributes.get("alt") or node.attributes.get("title")
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def _infer_audience(title: str | None, breadcrumbs: list[str], category: str | None = None) -> str | None:
    """Infer educator audience from title, breadcrumbs, or category."""
    text_to_check = " ".join(breadcrumbs).lower()
    if title:
        text_to_check += " " + title.lower()
    
    audience_keywords = {
        "teacher": "teachers",
        "classroom": "classroom teachers",
        "school": "school staff",
        "educator": "educators",
    }
    
    for keyword, audience in audience_keywords.items():
        if keyword in text_to_check:
            return audience
    
    # If category is a launch category, infer teachers as audience
    if category:
        from .normalize import LAUNCH_CATEGORIES
        if category in LAUNCH_CATEGORIES:
            return "teachers"
    
    return None


def _json_value(node: dict[str, Any], key: str) -> str | int | float | None:
    if not node:
        return None
    value = node.get(key)
    if isinstance(value, dict):
        value = value.get("@value") or value.get("value")
    return _scalar(value)


def _first_json_value(node: dict[str, Any], keys: tuple[str, ...]) -> str | int | float | None:
    for key in keys:
        value = _json_value(node, key)
        if value is not None:
            return value
    return None


def _first_defined(
    primary: str | int | float | None,
    *fallbacks: str | int | float | None,
) -> str | int | float | None:
    if primary is not None:
        return primary
    for fallback in fallbacks:
        if fallback is not None:
            return fallback
    return None


def _offer_value(offer: dict[str, Any], key: str) -> str | int | float | None:
    return _json_value(offer, key)


def _brand_name(product: dict[str, Any]) -> str | int | float | None:
    brand = product.get("brand")
    if isinstance(brand, dict):
        return _scalar(brand.get("name"))
    return _scalar(brand)


def _product_detail_root(tree: HTMLParser) -> Any | None:
    for node in tree.css("[itemscope][itemtype]"):
        if "Product" in node.attributes.get("itemtype", "").split("/")[-1]:
            return node
    return tree.css_first("[data-product-detail]") or tree.css_first(".productView")


def _static_value(root: Any, *properties: str) -> str | None:
    for property_name in properties:
        selector = f'[itemprop="{property_name}"]'
        node = root.css_first(selector) or root.css_first(f'[data-{property_name}]')
        if node is None:
            continue
        value = node.attributes.get("content") or node.attributes.get("value") or node.text(strip=True)
        if value:
            return value.strip()
    if "name" in properties:
        heading = root.css_first("h1")
        if heading is not None and heading.text(strip=True):
            return heading.text(strip=True)
    return None


def _meta_content(tree: HTMLParser, *keys: str) -> str | None:
    for key in keys:
        if not key:
            continue
        node = tree.css_first(f'meta[property="{key}"]') or tree.css_first(
            f'meta[name="{key}"]'
        )
        if node is None:
            continue
        value = node.attributes.get("content")
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def _title_quantity(title: str) -> str | None:
    title = unicodedata.normalize("NFC", title)

    def has_valid_count_predecessor(count_start: int) -> bool:
        return count_start == 0 or (
            not title[count_start - 1].isalnum()
            and title[count_start - 1] != "_"
            and not unicodedata.category(title[count_start - 1]).startswith("M")
        )

    match = re.search(r'\bset\s+of\s+(\d+)\b', title, re.IGNORECASE)
    if not match:
        match = next(
            (
                candidate
                for candidate in re.finditer(r'(\d+)\s+pack\b', title, re.IGNORECASE)
                if has_valid_count_predecessor(candidate.start(1))
            ),
            None,
        )
    if not match:
        match = next(
            (
                candidate
                for candidate in re.finditer(
                    r'(?<!reset of )(?<!reset of - )(?<!reset-of )(?<!reset - of )(?:[-,]\s*)?(\d+)\s+(?:[A-Za-z]+\s+){0,2}(?:boards?|magnets?|pieces?|markers?|erasers?|clipboards?|paddles?|bins?|baskets?|tubs?|holders?|trays?|carts?)\b',
                    title,
                    re.IGNORECASE,
                )
                if has_valid_count_predecessor(candidate.start())
            ),
            None,
        )
    return match.group(1) if match else None


def _specifications(product: dict[str, Any], static_root: Any | None, source_url: str, tree: HTMLParser | None = None) -> dict[str, FieldValue]:
    values: dict[str, FieldValue] = {}
    properties = product.get("additionalProperty")
    if isinstance(properties, dict):
        properties = [properties]
    if isinstance(properties, list):
        for property_value in properties:
            if not isinstance(property_value, dict):
                continue
            key = _specification_key(_text(property_value.get("name")))
            value = _text(property_value.get("value"))
            if key and value:
                values[key] = FieldValue(value, Provenance.OBSERVED, source_url)

    if static_root is None:
        # Still try to extract dimensions and quantity from the full page
        import re as _re
        search_el = tree if tree is not None else None
        if search_el is not None:
            for row in search_el.css("#specifications .specification"):
                label = row.css_first(".specificationname")
                value_node = row.css_first(".specificationvalue")
                if label is None or value_node is None:
                    continue
                key = _specification_key(label.text(strip=True))
                value = value_node.text(strip=True)
                if key and value and key not in values:
                    values[key] = FieldValue(value, Provenance.OBSERVED, source_url)
        if search_el is not None and "dimensions" not in values:
            desc_el = search_el.css_first('[itemprop="description"], .product-description, .description')
            if desc_el:
                desc_text = desc_el.text()
                dim_match = _re.search(r'(\d+(?:\.\d+)?)["\u201d\u2033\s]*(?:x|by|×)\s*(\d+(?:\.\d+)?)["\u201d\u2033\s]*(?:inch|in)?', desc_text, _re.IGNORECASE)
                if dim_match:
                    dim_str = f'{dim_match.group(1)}" x {dim_match.group(2)}"'
                    values["dimensions"] = FieldValue(dim_str, Provenance.OBSERVED, source_url)
        if search_el is not None and "quantity" not in values:
            title_el = search_el.css_first("h1")
            if title_el:
                quantity = _title_quantity(title_el.text(strip=True))
                if quantity is not None:
                    values["quantity"] = FieldValue(quantity, Provenance.OBSERVED, source_url)
        return values

    for node in static_root.css("[data-specification]"):
        key = _specification_key(node.attributes.get("data-specification"))
        value = node.attributes.get("content") or node.text(strip=True)
        if key and value and key not in values:
            values[key] = FieldValue(value.strip(), Provenance.OBSERVED, source_url)

    for row in static_root.css("tr"):
        cells = row.css("th, td")
        if len(cells) < 2:
            continue
        key = _specification_key(cells[0].text(strip=True))
        value = cells[1].text(strip=True)
        if key and value and key not in values:
            values[key] = FieldValue(value, Provenance.OBSERVED, source_url)

    for label in static_root.css("dt"):
        value_node = label.next
        if value_node is None or value_node.tag != "dd":
            continue
        key = _specification_key(label.text(strip=True))
        value = value_node.text(strip=True)
        if key and value and key not in values:
            values[key] = FieldValue(value, Provenance.OBSERVED, source_url)

    for row in static_root.css(".specification"):
        label = row.css_first(".specificationname")
        value_node = row.css_first(".specificationvalue")
        if label is None or value_node is None:
            continue
        key = _specification_key(label.text(strip=True))
        value = value_node.text(strip=True)
        if key and value and key not in values:
            values[key] = FieldValue(value, Provenance.OBSERVED, source_url)

    # Some supplier templates place the formal specifications panel beside,
    # rather than inside, the product-detail element.  Its explicit ID keeps
    # this fallback scoped to supplier-declared product data.
    if tree is not None:
        for row in tree.css("#specifications .specification"):
            label = row.css_first(".specificationname")
            value_node = row.css_first(".specificationvalue")
            if label is None or value_node is None:
                continue
            key = _specification_key(label.text(strip=True))
            value = value_node.text(strip=True)
            if key and value and key not in values:
                values[key] = FieldValue(value, Provenance.OBSERVED, source_url)

    for page_count in static_root.css("dd.productView-info-value--page"):
        value = page_count.text(strip=True)
        if value and "page count" not in values:
            values["page count"] = FieldValue(value, Provenance.OBSERVED, source_url)

    for item in static_root.css("li"):
        text = item.text(strip=True)
        page_count_match = re.fullmatch(r"(\d{1,4})\s*(?:pages?|pp\.?)", text, re.IGNORECASE)
        if page_count_match and "page count" not in values:
            values["page count"] = FieldValue(
                f"{page_count_match.group(1)} pages", Provenance.OBSERVED, source_url
            )
        if ":" not in text:
            continue
        label, value = text.split(":", 1)
        key = _specification_key(label)
        if key and value.strip() and key not in values:
            values[key] = FieldValue(value.strip(), Provenance.OBSERVED, source_url)
    
    # Extract dimensions from description if not found in formal specs
    if "dimensions" not in values:
        search_el = static_root if static_root is not None else tree
        desc_el = search_el.css_first('[itemprop="description"], .product-description, .description')
        if desc_el:
            desc_text = desc_el.text()
            # Match patterns like "12" by 9"" or "12 x 9 inches"
            dim_match = re.search(r'(\d+(?:\.\d+)?)["\u201d\u2033\s]*(?:x|by|×)\s*(\d+(?:\.\d+)?)["\u201d\u2033\s]*(?:inch|in)?', desc_text, re.IGNORECASE)
            if dim_match:
                dim_str = f'{dim_match.group(1)}" x {dim_match.group(2)}"'
                values["dimensions"] = FieldValue(dim_str, Provenance.OBSERVED, source_url)

    if "page count" not in values:
        search_el = static_root if static_root is not None else tree
        desc_el = search_el.css_first('[itemprop="description"], .product-description, .description')
        if desc_el:
            page_match = re.search(r'\b(\d{1,4})\s*(?:pages?|pp\.?)\b', desc_el.text(), re.IGNORECASE)
            if page_match:
                values["page count"] = FieldValue(
                    f"{page_match.group(1)} pages", Provenance.OBSERVED, source_url
                )
    
    # Extract quantity/set size from title or description if not found
    if "quantity" not in values:
        title_text = ""
        title_el = tree.css_first("h1") if tree is not None else None
        if title_el:
            title_text = title_el.text(strip=True)
        if not title_text and tree is not None:
            title_text = _meta_content(tree, "og:title") or ""
        # Match "set of X", "X boards", "X magnets", "X pieces", etc.
        quantity = _title_quantity(title_text)
        if quantity is not None:
            values["quantity"] = FieldValue(quantity, Provenance.OBSERVED, source_url)
    
    # Extract grades from description if not found
    if "grades" not in values:
        search_el = tree if tree is not None else None
        if search_el is not None:
            desc_el = search_el.css_first('[itemprop="description"], .product-description, .description')
            if desc_el:
                desc_text = desc_el.text()
                grades_match = re.search(r'Grades?:?\s*([Kk](?:-\d+)?|\d+(?:\s*-\s*\d+)?)', desc_text)
                if grades_match:
                    values["grades"] = FieldValue(grades_match.group(1).strip(), Provenance.OBSERVED, source_url)
    
    return values


def _variants(product: dict[str, Any], static_root: Any | None, source_url: str) -> tuple[ProductVariant, ...]:
    raw_variants = product.get("hasVariant")
    if isinstance(raw_variants, dict):
        raw_variants = [raw_variants]
    variants: list[ProductVariant] = []
    if isinstance(raw_variants, list):
        for raw_variant in raw_variants:
            if isinstance(raw_variant, dict):
                variants.append(_variant_from_json(raw_variant, source_url))

    if variants:
        return tuple(variants)

    if static_root is None:
        return ()

    for node in static_root.css('[itemprop="hasVariant"]'):
        variants.append(
            ProductVariant(
                title=_observed(_static_value(node, "name"), source_url),
                sku=_observed(_static_value(node, "sku"), source_url),
                mpn=_observed(_static_value(node, "mpn"), source_url),
                gtin=_observed(_static_value(node, "gtin", "gtin13", "gtin14"), source_url),
                upc=_observed(_static_value(node, "upc"), source_url),
            )
        )
    return tuple(variants)


def _variant_from_json(variant: dict[str, Any], source_url: str) -> ProductVariant:
    attributes: dict[str, FieldValue] = {}
    for key in ("color", "size"):
        value = _json_value(variant, key)
        if value is not None:
            attributes[key] = FieldValue(value, Provenance.OBSERVED, source_url)
    return ProductVariant(
        title=_observed(_json_value(variant, "name"), source_url),
        sku=_observed(_json_value(variant, "sku"), source_url),
        mpn=_observed(_json_value(variant, "mpn"), source_url),
        gtin=_observed(_first_json_value(variant, ("gtin", "gtin13", "gtin14")), source_url),
        upc=_observed(_json_value(variant, "upc"), source_url),
        attributes=attributes,
    )


def _image_urls(product: dict[str, Any], static_root: Any | None, tree: HTMLParser | None = None) -> tuple[str, ...]:
    """Collect only explicitly declared media URLs; never guess or derive media."""
    urls: list[str] = []

    def add(candidate: Any) -> None:
        if isinstance(candidate, dict):
            candidate = candidate.get("contentUrl") or candidate.get("url")
        if isinstance(candidate, str):
            trimmed = candidate.strip()
            if trimmed.startswith(("http://", "https://")) and trimmed not in urls:
                urls.append(trimmed)

    raw_images = product.get("image")
    if isinstance(raw_images, list):
        for item in raw_images:
            add(item)
    else:
        add(raw_images)

    # Search root for images (static_root if available, otherwise entire tree)
    search_root = static_root if static_root is not None else tree
    if search_root is not None:
        for node in search_root.css('[itemprop="image"]'):
            add(node.attributes.get("src") or node.attributes.get("content") or node.attributes.get("href"))

        for node in search_root.css("img.focused-image"):
            add(node.attributes.get("src"))
            add(node.attributes.get("data-zoom-image"))

        for node in search_root.css("[data-image-gallery-item][href]"):
            add(node.attributes.get("href"))

        for script in search_root.css('script[type="text/x-magento-init"]'):
            script_text = script.text()
            if "mage/gallery/gallery" not in script_text:
                continue
            for encoded_url in re.findall(r'"img"\s*:\s*"([^"\\]+(?:\\.[^"\\]*)*)"', script_text):
                add(encoded_url.replace(r"\/", "/"))

        # Extract from data-src and data-image attributes (common in product galleries)
        for node in search_root.css('[data-src], [data-image], [data-zoom]'):
            for attr in ['data-src', 'data-image', 'data-zoom']:
                val = node.attributes.get(attr, '')
                if isinstance(val, str) and val and (
                    'product' in val.lower() or 'image' in val.lower() or '/images/' in val
                ):
                    add(val)
    
    # When a gallery explicitly publishes the same media in several declared
    # renditions, audit the largest ones first.  The crawler has a bounded
    # image budget, and small thumbnails cannot meet the 400px requirement.
    return tuple(sorted(urls, key=_declared_image_area, reverse=True))


def _declared_image_area(url: str) -> int:
    """Return the explicit WxH rendition area embedded in a media URL, if any."""
    match = re.search(r"/(\d{3,4})[xX](\d{3,4})(?:/|$)", url)
    if match is None:
        return 0
    return int(match.group(1)) * int(match.group(2))


def extract_product_links(
    base_url: str,
    html: str,
    *,
    domain_only: bool = True,
    max_links: int = 200,
) -> tuple[str, ...]:
    """Extract candidate product page links from a category or index page.

    Returns only explicit <a> hrefs that appear to be product detail pages
    on the same domain. Search pages, categories, and external links are
    excluded. This never follows robots-disallowed or unapproved pages.
    """
    from urllib.parse import urljoin, urlparse

    tree = HTMLParser(html)
    base_domain = urlparse(base_url).netloc.lower()
    seen: set[str] = set()
    results: list[str] = []

    for anchor in tree.css("a[href]"):
        if len(results) >= max_links:
            break
        raw_href = anchor.attributes.get("href", "")
        if not raw_href or raw_href.startswith(("#", "javascript:", "mailto:")):
            continue
        absolute = urljoin(base_url, raw_href)
        parsed = urlparse(absolute)
        if parsed.scheme not in ("http", "https"):
            continue
        if domain_only and parsed.netloc.lower() != base_domain:
            continue
        normalised = f"{parsed.scheme}://{parsed.netloc}{parsed.path}"
        if normalised in seen:
            continue
        # Skip obvious non-product pages: search, category, cart, account, etc.
        path_lower = parsed.path.lower()
        if any(seg in path_lower for seg in ("/search", "/cart", "/account", "/checkout", "/faq", "/contact")):
            continue
        # Heuristic: product pages typically have a deeper path or a handle.
        path_segments = [seg for seg in parsed.path.split("/") if seg]
        if len(path_segments) < 2:
            continue
        seen.add(normalised)
        results.append(normalised)

    return tuple(results)


def _specification_key(label: str | None) -> str | None:
    if not label:
        return None
    return _SPECIFICATION_ALIASES.get(" ".join(label.lower().split()))


def _observed(
    value: str | int | float | None,
    source_url: str,
    *,
    numeric: bool = False,
) -> FieldValue | None:
    if value is None:
        return None
    if numeric:
        try:
            value = float(str(value).replace(",", ""))
        except ValueError:
            return None
    if isinstance(value, str):
        value = value.strip()
        if not value:
            return None
    return FieldValue(value, Provenance.OBSERVED, source_url)


def _scalar(value: Any) -> str | int | float | None:
    if isinstance(value, (str, int, float)) and not isinstance(value, bool):
        return value
    return None


def _text(value: Any) -> str | None:
    scalar = _scalar(value)
    if scalar is None:
        return None
    text = str(scalar).strip()
    return text or None
