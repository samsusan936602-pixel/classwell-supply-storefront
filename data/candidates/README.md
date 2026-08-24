# Private catalog candidates

This directory is a private, non-storefront pipeline. Its files are never imported by public catalog routes. The public 100-product demo catalog remains in `src/data/catalog.ts` until separately authorized replacement work occurs.

The required boundary is:

`discover → access-check → fetch → parse → normalize → deduplicate → image-audit → product-audit → candidate export → human review → publish`

## TypeScript candidate pipeline

1. `npm run catalog:discover` writes `discovery.json`. Robots observations never grant access permission or commercial rights; every discovery remains fetch-ineligible.
2. A reviewer prepares a local `pages.json` matching `pages.example.json`. Fetch occurs only when `robotsStatus` is `allowed` and `permissionStatus` is `approved`. Unknown, denied, or unclear access creates a private rejected record and performs no fetch.
3. `npm run catalog:ingest -- data/candidates/pages.json` fetches permitted public pages, parses Product JSON-LD, normalizes observable facts, marks duplicates, runs image/product audits, and atomically writes `candidate-export.json` plus `candidate-export-report.json`.
4. Normalization always assigns `productAudience: "unknown"`, product/media rights `status: "unverified"`, and `humanReview.status: "pending"`. Public visibility is not commercial-use permission.
5. A human reviewer verifies factual fields, adult-educator classification, allowed price, at least three 1200×1200 images with useful alt text, product rights evidence, per-image rights evidence, and access provenance. Approved records are copied into a local `reviewed.json`; evidence must include its URL, reviewer identity, and review timestamp.
6. `npm run catalog:publish -- data/candidates/reviewed.json` evaluates every reviewed record and atomically writes `publishable.json` plus `publication-report.json`. The report includes candidate, accepted, and rejected counts, rejected IDs/reasons, and a reason summary.

## Python crawler (`npm run catalog:crawl`)

The Python crawler is a private candidate collector. It never publishes anything, never calls the TypeScript publish step, and never writes `src/data/catalog.ts` or anything under `src/` or `public/`.

1. Prepare a private `crawl-seeds.json` (git-ignored) with a list of seed origins. Each seed requires `origin`, `source`, and `evidenceUrl`. Optional `robotsText` records offline robots evidence; optional `productUrls` lists explicit product pages to visit. Search pages are never crawled.
2. Run `npm run catalog:crawl -- --seeds data/candidates/crawl-seeds.json --output data/candidates`.
3. Use `--browser` flag for JavaScript-rendered sites (requires Playwright):
   ```
   npm run catalog:crawl -- --seeds data\candidates\crawl-seeds.json --output data\candidates --browser
   ```
4. Direct crawl mode: all seeds are automatically approved. The crawler respects robots.txt but does not require human approval.
5. Hard limits: at most 50 domains, 5,000 product pages, and 8 active domains per run; one request at a time per domain with at least a1-second interval; `Retry-After` and exponential backoff are both capped. Requested overrides are clamped to these maximums.
6. Each of the five launch categories counts at most 20 complete candidates. A candidate counts only when every required supplier fact is observed, its price is inside $9.99–$79.99, and at least three images passed the conservative audit. Shortfalls are reported honestly and never filled with incomplete or invented records.
7. Image audit rejects oversized/corrupt files, sub-1200px or sub-2MP frames, suspect URL tokens, semi-transparent pixel overlays, tiled watermark patterns, collages/size charts, and frame-filling text; uncertain images are rejected, never repaired, cropped, or de-watermarked. Accepted media lands in the private `media-quarantine/` directory with `rights_status: "unverified"`.
8. Outputs are private only: `crawl-report.json` (counts, shortfalls, rejection summary, blocked domains) and `crawl-observations.jsonl` (field-level provenance per observation), both written atomically, plus the resumable `crawler.sqlite3`.
9. Review `crawl-report.json` and quarantined media before creating `reviewed.json`. Run `npm run catalog:publish` only after named human rights review.
10. Never copy crawler media into `public/` or `src/data/catalog.ts` automatically.

### Known limitations

- Most modern e-commerce sites use JavaScript rendering. The `--browser` flag uses Playwright headless Chromium to render pages.
- Sites with aggressive bot detection may still block access (403, CAPTCHA).
- Product data completeness varies by vendor. Some vendors provide full JSON-LD structured data; others require static HTML parsing.
- Price ranges are vendor-specific. Some vendors only carry low-priced items (below $9.99 minimum) which are correctly rejected as outside launch range.
- Resumable crawling: SQLite persists each URL's outcome. Restarted runs restore category quota occupancy and skip already-processed URLs.

## Field-level provenance gate

Candidate records may carry `provenance` for `title`, `sku`, `price`, and `specifications` (`observed` | `normalized` | `derived` | `generated`). Publication evaluation rejects any `generated` required supplier fact, rejects `derived` SKU/price/specification values, and accepts `normalized` only when the observed raw value is retained in `rawFacts`.

Fetch errors, robots denial, unclear permission, parse failure, duplicates, unknown or child-directed audience, incomplete product data, generated or derived supplier facts, unverified rights, insufficient or undersized images, missing image rights evidence, out-of-range prices, non-USD currency, and missing human approval all block publication.

The tools do not bypass access controls, solve CAPTCHAs, evade rate limits, ignore robots directives, remove watermarks, or treat publicly visible media as commercially licensed. Candidate export is not publication, and publication manifest generation does not replace the storefront catalog.
