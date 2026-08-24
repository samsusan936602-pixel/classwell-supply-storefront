# Really Good Stuff Candidate Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repair explicit media and quantity-specification extraction, then discover and crawl additional approved Really Good Stuff candidates privately.

**Architecture:** Extend the existing parser narrowly for the supplier's explicit product-gallery markup and title quantities.  Keep image acceptance in `images.py` unchanged because its 400-pixel rule already admits 645-pixel media.  Use the existing browser fetcher, fresh per-product contexts, and private output directory for paced discovery and crawl collection.

**Tech Stack:** Python 3, Playwright, selectolax, Pillow, pytest, Vitest.

---

## File structure

- Modify: `scripts/catalog/crawler/parser.py` — explicit gallery URLs and quantity patterns.
- Modify: `tests/crawler/test_parser.py` — regression coverage for explicit supplier facts.
- Modify: `data/candidates/crawl-seeds.json` — approved public product URLs only.
- Read: `scripts/catalog/crawler/images.py`, `scripts/catalog/crawler/headless.py`, `data/candidates/crawl-report.json` — audit and result evidence.

### Task 1: Prove and repair gallery URL extraction

**Files:**
- Modify: `tests/crawler/test_parser.py`
- Modify: `scripts/catalog/crawler/parser.py`

- [ ] **Step 1: Write the failing regression test**

Add a product page fixture inline with three `<img class="focused-image" src="https://cdn.supplier.example/images/products/645Wx645H/item-A.jpg">` values and expect `parse_product_page(...).image_urls` to include all three URLs.

- [ ] **Step 2: Verify the red state**

Run: `py -m pytest tests/crawler/test_parser.py -q`

Expected: the new assertion fails because `_image_urls()` only accepts itemprop image `src` values and `data-src`-style attributes.

- [ ] **Step 3: Implement the narrow parser change**

Read `src` and `data-zoom-image` only from `img.focused-image` nodes, using the existing `add()` function to require absolute URLs and deduplicate them.

- [ ] **Step 4: Verify green**

Run: `py -m pytest tests/crawler/test_parser.py -q`

Expected: all parser tests pass.

### Task 2: Prove and repair descriptive quantity extraction

**Files:**
- Modify: `tests/crawler/test_parser.py`
- Modify: `scripts/catalog/crawler/parser.py`

- [ ] **Step 1: Write the failing regression test**

Use a product title `Magnetic Demonstration Kit - 1 dry erase board, 50 magnets` with an observed SKU, price, currency, category, and audience.  Assert `product.specifications["quantity"].value == "1"` and that completeness does not contain `missing-specification`.

- [ ] **Step 2: Verify the red state**

Run: `py -m pytest tests/crawler/test_parser.py -q`

Expected: the new assertion fails because the existing pattern does not allow descriptor words between the count and product noun.

- [ ] **Step 3: Implement the minimal extraction pattern**

Add one ordered quantity pattern for a number, zero to two alphabetic descriptors, and the recognized item nouns `board`, `magnet`, `piece`, `marker`, `eraser`, `clipboard`, or `paddle`.  Use only title text and existing observed provenance.

- [ ] **Step 4: Verify green**

Run: `py -m pytest tests/crawler/test_parser.py -q`

Expected: all parser tests pass.

### Task 3: Verify 645-pixel audit behavior

**Files:**
- Read: `scripts/catalog/crawler/images.py`
- Test: `tests/crawler/test_images.py`

- [ ] **Step 1: Add a 645 by 645 JPEG regression test**

Create a simple clean JPEG at 645 by 645 and assert `audit_image_bytes(...).accepted is True`, width and height are 645, and the URL has no suspect token.

- [ ] **Step 2: Verify red or existing coverage**

Run: `py -m pytest tests/crawler/test_images.py -q`

Expected: the exact test initially fails only if the current audit threshold excludes 645 pixels.

- [ ] **Step 3: Keep the audit implementation unchanged when green**

The existing constants `MIN_SHORTEST_EDGE = 400` and `MIN_PIXELS = 400_000` are the approved policy.  Do not change them if the regression passes.

### Task 4: Pace category discovery and update seeds

**Files:**
- Modify: `data/candidates/crawl-seeds.json`

- [ ] **Step 1: Wait at least 15 minutes after the observed 403**

Do not issue same-domain category requests before the cooldown.  Retain the existing product URLs as the first seed entries.

- [ ] **Step 2: Fetch approved public category pages one at a time**

Use a fresh browser context per category and a 15-second interval.  Query only `a[href*="/p/"]` product links, normalize same-origin URLs, and exclude non-product paths.

- [ ] **Step 3: Validate candidate URLs before writing**

For each candidate, inspect one product page only when the crawl quota needs it.  Keep only URLs that return 200 and provide an observed SKU, in-range price, category mapping, adult-educator audience, at least one specification, and at least three accepted images.

- [ ] **Step 4: Update the explicit seed list**

Append only the validated URLs to `data/candidates/crawl-seeds.json`; retain the existing robots evidence and approved origin.  Do not add a new domain.

### Task 5: Run and verify the private candidate crawl

**Files:**
- Output: `data/candidates/crawler.sqlite3`, `data/candidates/crawl-observations.jsonl`, `data/candidates/crawl-report.json`, `data/candidates/media-quarantine/`

- [ ] **Step 1: Run bounded crawls**

Run: `py -m scripts.catalog.crawler.cli --seeds data/candidates/crawl-seeds.json --output data/candidates --max-pages 20 --max-domains 1 --browser`

Expected: no public files are written; each completed candidate has three or more audited media records.

- [ ] **Step 2: Inspect the report and observations**

Confirm all five category counts are 20 before claiming the 100-candidate target.  If a category has a shortfall, report the actual reason and continue only with newly validated supplier pages after the configured cooldown.

- [ ] **Step 3: Run full regression suites**

Run: `py -m pytest tests/ -q` then `npx vitest run`.

Expected: both commands exit 0.

## Plan self-review

- Spec coverage: explicit images, missing specifications, 645-pixel auditing, cautious seed expansion, private candidate collection, and test verification each have a task.
- Scope: no public catalog, access control, domain, or image-quality policy is widened.
- Type consistency: all changes use existing `ProductObservation`, `FieldValue`, and `audit_image_bytes` interfaces.
