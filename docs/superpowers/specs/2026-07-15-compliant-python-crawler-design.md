# Compliant Python Catalog Crawler Design

## Objective

Build a Python 3.14 crawler that gathers public, factual product data into Classwell's private candidate pipeline. It must pursue the five existing launch categories until each has at least 20 complete candidates, while preserving the existing TypeScript publication gate and leaving the public 100-product demo catalog unchanged.

## Non-goals

- Do not publish, sell, or replace the storefront catalog.
- Do not bypass robots directives, login, CAPTCHAs, paywalls, access controls, rate limits, or watermarks.
- Do not treat public visibility as commercial-use permission.
- Do not invent supplier SKUs, variants, dimensions, materials, quantities, inventory, prices, or legal rights.

## Crawl boundary

The crawler follows this ordered boundary:

`discover -> access-check -> fetch -> parse -> normalize -> deduplicate -> image-audit -> product-audit -> candidate export -> human review -> publish`

It starts with the existing configured supplier domains, their public sitemaps and public category pages. It may queue a related manufacturer or product domain only when discovered from an allowed page and judged relevant to a launch category. Every new domain starts again at access-check; no queued domain is fetched until its robots status is `allowed` and its access review is explicitly `approved`.

The crawler must not scrape search-engine result pages. A future approved search API adapter may add domain seeds, but it is outside this implementation.

## Throughput and stopping rules

- Target: at least 20 complete private candidates per launch category; at least 100 total.
- Ceiling: 50 domains and 5,000 product pages per run.
- Concurrency: up to 8 active domains, one in-flight request per domain.
- Politeness: honor `Crawl-delay`; otherwise wait at least one second between requests to a domain. Honor `Retry-After`; do not retry 401, 403, 404, or CAPTCHA-like responses. Retry transient network and 5xx failures at most twice.
- Stop a category once 20 complete candidates are collected. Stop the run when all quotas are met or the ceiling is reached. Report unmet quotas honestly.

## Required candidate facts

A complete candidate requires direct public evidence for all of the following:

- Product title and brand/manufacturer.
- At least one real product identifier: supplier SKU, MPN, GTIN, or UPC.
- At least one concrete specification: dimensions, material, capacity, package quantity, or documented use information.
- Public price and currency.
- A launch-category match and an adult-educator classification.
- Variants and their SKU/options only when explicitly exposed; a product may be a single-variant product but variants must never be fabricated.
- At least three accepted images.

The crawler can normalize units, categories, option labels, and prices. It can create a Classwell internal candidate ID, slug, and deduplication key. Every stored field carries provenance: `observed`, `normalized`, `derived`, or `generated`. Generated values are never presented as supplier facts.

## Image gate

Image files are fetched only after the product page passes access and factual-completeness gates. They are downloaded first into a temporary folder and are retained only when all checks pass:

- Minimum shortest edge of 1,200 pixels and at least 2 megapixels; no upscaling.
- Maximum 6 MB per image and at most four retained images per product.
- Reject low-sharpness, over-compressed, collage, dimension-chart, packaging-text-dominant, or ambiguous-subject images.
- Reject images with suspected watermarks, URLs, copyright overlays, or large branding overlays. Rejected temporary images are deleted without alteration.
- Use SHA-256 and perceptual hashes to deduplicate images.
- Accepted files enter `data/candidates/media-quarantine/` with original URL, response type, hash, dimensions, timestamps, and `unverified` rights status. They never enter `public/` automatically.

The image gate is intentionally conservative: uncertain images are rejected rather than retained.

## Storage and outputs

SQLite stores the crawl queue, domain state, request timing, retries, URL hashes, parsed facts, audit results, and resume checkpoints. JSONL stores immutable observation events. Private files include:

- `data/candidates/crawl-report.json`
- `data/candidates/crawl-observations.jsonl`
- `data/candidates/crawler.sqlite3`
- `data/candidates/media-quarantine/`

After normalize, deduplicate, image audit, and product audit, the crawler emits records compatible with the existing TypeScript candidate schema. Existing TypeScript code remains the publication authority: human review and `catalog:publish` alone may create `publishable.json` and `publication-report.json`.

## Failure handling

Every rejected URL or record receives a stable reason. Reasons include robots denial, access not approved, HTTP failure, parse failure, missing identifier, missing specification, missing price, category mismatch, unknown audience, duplicate, insufficient images, image quality failure, suspected watermark, incomplete rights evidence, and missing human approval.

Manifest and report writes use temporary files and rollback-safe replacement. A failed crawl never changes `src/data/catalog.ts`, public assets, checkout data, inventory claims, or the public site.

## Dependencies and test strategy

The crawler uses a small Python dependency set suitable for Python 3.14: an async HTTP client, an HTML selector, Pillow/OpenCV-style image inspection, perceptual hashing, and SQLite from the standard library. It does not require a browser, proxy rotation, or external paid API.

Tests run against a local HTTP fixture server only. They cover robots denial, access gate refusal, crawl-delay, 429 handling, retry limits, JSON-LD and static HTML extraction, missing factual fields, variant extraction, duplicate records, low-resolution images, suspected watermark rejection, atomic output recovery, and quota reporting. No automated test fetches an external product site.

## Acceptance criteria

- Complete candidates are private and traceable to public sources.
- Each launch category reaches 20 complete candidates only when evidence exists; otherwise the report states the shortfall.
- No unverified media or generated product fact reaches the public catalog.
- The existing 100-product/300-variant demo catalog stays unchanged.
- The crawler passes its own tests plus the existing `catalog:validate`, TypeScript, lint, and full project verification.
