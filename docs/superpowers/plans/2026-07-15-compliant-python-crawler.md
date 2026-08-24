# Compliant Python Catalog Crawler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a resumable Python 3.14 crawler that collects complete public product facts and high-quality quarantined images into Classwell's private candidate pipeline without changing the public demo catalog.

**Architecture:** A Python package under `scripts/catalog/crawler/` owns domain discovery, access checks, polite fetching, static JSON-LD/HTML parsing, normalization, image quarantine, SQLite resume state, and private reports. The TypeScript catalog pipeline remains the only publication path: Python exports private records with field provenance, then existing candidate evaluation and human review decide whether anything may be published.

**Tech Stack:** Python 3.14, `httpx`, `selectolax`, Pillow, ImageHash, SQLite, pytest, Next.js/TypeScript catalog schema, Vitest.

---

## File structure

### Create

- `requirements-crawler.txt` — pinned Python crawler/test dependencies.
- `scripts/__init__.py` — Python package marker.
- `scripts/catalog/__init__.py` — Python package marker.
- `scripts/catalog/crawler/__init__.py` — crawler package marker.
- `scripts/catalog/crawler/models.py` — typed dataclasses/enums for crawl state, provenance, observations, media, and reports.
- `scripts/catalog/crawler/storage.py` — SQLite queue/checkpoint store and atomic JSON/JSONL writers.
- `scripts/catalog/crawler/access.py` — robots parsing, access-gate decisions, retry policy, per-domain timing.
- `scripts/catalog/crawler/parser.py` — JSON-LD and static HTML product-fact extraction.
- `scripts/catalog/crawler/normalize.py` — category mapping, unit normalization, variant/spec completeness evaluation, duplicate keys.
- `scripts/catalog/crawler/images.py` — temporary image download, quality/watermark heuristics, hashes, and quarantine retention.
- `scripts/catalog/crawler/engine.py` — bounded async crawl orchestration and category-quota stop logic.
- `scripts/catalog/crawler/cli.py` — `catalog:crawl` command-line entry point.
- `tests/crawler/conftest.py` — local HTTP/image fixtures and temporary workspace helper.
- `tests/crawler/test_access.py` — robots, access, rate-limit, and retry tests.
- `tests/crawler/test_parser.py` — JSON-LD/HTML facts, variants, and completeness tests.
- `tests/crawler/test_images.py` — resolution, blur, overlay, hash, quarantine, and deletion tests.
- `tests/crawler/test_engine.py` — quotas, domain expansion, resume, failure reporting, and atomic artifact tests.
- `tests/crawler/fixtures/product-page.html` — complete public product fixture.
- `tests/crawler/fixtures/incomplete-product-page.html` — missing SKU/specification fixture.
- `tests/crawler/fixtures/robots-allow.txt` — allowed robots fixture.
- `tests/crawler/fixtures/robots-deny.txt` — denied robots fixture.

### Modify

- `.gitignore` — ignore crawler SQLite database, JSONL observations, crawl reports, temporary images, and quarantined binary media.
- `package.json` — add `test:crawler`, `catalog:crawl`, and include crawler tests in `verify` after dependencies are installed.
- `src/catalog/candidate-schema.ts` — add optional field-level provenance compatible with existing private candidate records.
- `src/catalog/publish-candidates.ts` — reject generated/derived values for required supplier facts at publication time.
- `tests/catalog-publication.test.ts` — assert provenance cannot turn generated facts into publishable supplier data.
- `data/candidates/README.md` — document crawler inputs, outputs, limits, quarantine, and human-review handoff.

## Task 1: Establish Python crawler dependencies and private file boundaries

**Files:**

- Create: `requirements-crawler.txt`
- Modify: `.gitignore`
- Modify: `package.json`
- Create: `tests/crawler/conftest.py`

- [ ] **Step 1: Write a failing Python environment test**

Create `tests/crawler/test_environment.py`:

```python
from scripts.catalog.crawler.models import Provenance, RunLimits


def test_default_limits_preserve_polite_private_crawling() -> None:
    limits = RunLimits()

    assert limits.max_domains == 50
    assert limits.max_product_pages == 5_000
    assert limits.max_images_per_product == 4
    assert limits.min_request_interval_seconds == 1.0
    assert Provenance.OBSERVED.value == "observed"
```

- [ ] **Step 2: Verify the test is red**

Run:

```powershell
py -m pytest tests/crawler/test_environment.py -q
```

Expected: FAIL with `ModuleNotFoundError: No module named 'scripts.catalog.crawler'`.

- [ ] **Step 3: Add the dependency and package skeleton**

Create `requirements-crawler.txt`:

```text
httpx==0.28.1
selectolax==0.3.28
Pillow==11.1.0
ImageHash==4.3.2
pytest==8.3.5
```

Create `scripts/__init__.py`, `scripts/catalog/__init__.py`, and `scripts/catalog/crawler/__init__.py` as empty package-marker files. Create `scripts/catalog/crawler/models.py`:

```python
from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum


class Provenance(StrEnum):
    OBSERVED = "observed"
    NORMALIZED = "normalized"
    DERIVED = "derived"
    GENERATED = "generated"


@dataclass(frozen=True)
class RunLimits:
    max_domains: int = 50
    max_product_pages: int = 5_000
    max_images_per_product: int = 4
    min_request_interval_seconds: float = 1.0
    max_retries: int = 2
    max_image_bytes: int = 6 * 1024 * 1024
```

Append to `.gitignore`:

```text
data/candidates/crawler.sqlite3
data/candidates/crawl-observations.jsonl
data/candidates/crawl-report.json
data/candidates/crawl-seeds.json
data/candidates/media-quarantine/
data/candidates/media-tmp/
```

Add scripts to `package.json`:

```json
"test:crawler": "py -m pytest tests/crawler -q",
"catalog:crawl": "py -m scripts.catalog.crawler.cli"
```

- [ ] **Step 4: Install isolated Python dependencies and verify green**

Run:

```powershell
py -m pip install -r requirements-crawler.txt
py -m pytest tests/crawler/test_environment.py -q
```

Expected: one passing test. Do not install browser automation, proxy, CAPTCHA, or anti-bot packages.

- [ ] **Step 5: Commit only after explicit authorization**

Do not run unless the user expressly authorizes a commit:

```powershell
git add requirements-crawler.txt .gitignore package.json scripts/catalog/crawler tests/crawler
git commit -m "build: add private catalog crawler foundation"
```

## Task 2: Define observations, provenance, and SQLite resume storage

**Files:**

- Modify: `scripts/catalog/crawler/models.py`
- Create: `scripts/catalog/crawler/storage.py`
- Create: `tests/crawler/test_storage.py`

- [ ] **Step 1: Write failing storage tests**

Create `tests/crawler/test_storage.py`:

```python
from pathlib import Path

from scripts.catalog.crawler.models import CrawlStatus, ProductObservation
from scripts.catalog.crawler.storage import CrawlStore


def test_store_resumes_pending_urls_and_retains_rejection_reason(tmp_path: Path) -> None:
    store = CrawlStore(tmp_path / "crawler.sqlite3")
    store.enqueue("https://supplier.example/products/planner", "teacher-planners")
    store.mark_rejected("https://supplier.example/products/planner", "missing-specification")

    pending = store.next_pending_url()

    assert pending is None
    assert store.status_for("https://supplier.example/products/planner") == CrawlStatus.REJECTED
    assert store.reasons_for("https://supplier.example/products/planner") == ["missing-specification"]


def test_store_writes_jsonl_observations_atomically(tmp_path: Path) -> None:
    store = CrawlStore(tmp_path / "crawler.sqlite3")
    observation = ProductObservation.minimum_rejected(
        source_url="https://supplier.example/products/blocked",
        reason="robots-disallowed",
    )

    store.append_observation(tmp_path / "crawl-observations.jsonl", observation)

    assert (tmp_path / "crawl-observations.jsonl").read_text(encoding="utf-8").count("robots-disallowed") == 1
```

- [ ] **Step 2: Verify red**

Run:

```powershell
py -m pytest tests/crawler/test_storage.py -q
```

Expected: FAIL because `CrawlStore`, `CrawlStatus`, and `ProductObservation` do not exist.

- [ ] **Step 3: Implement the typed private record model**

Extend `models.py` with the following minimum interfaces:

```python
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
class ProductObservation:
    source_url: str
    status: CrawlStatus
    reasons: tuple[str, ...]
    category: str | None = None
    complete: bool = False
    title: FieldValue | None = None

    @classmethod
    def minimum_rejected(cls, source_url: str, reason: str) -> "ProductObservation":
        return cls(source_url=source_url, status=CrawlStatus.REJECTED, reasons=(reason,))
```

Implement `storage.py` with a `CrawlStore` that creates a `urls` table with `url`, `category`, `status`, and `reasons_json`; uses parameterized SQLite statements; serializes observations before appending; and writes a temporary JSONL file followed by `Path.replace()`.

- [ ] **Step 4: Verify green**

Run:

```powershell
py -m pytest tests/crawler/test_storage.py -q
```

Expected: two passing tests.

- [ ] **Step 5: Commit only after explicit authorization**

```powershell
git add scripts/catalog/crawler/models.py scripts/catalog/crawler/storage.py tests/crawler/test_storage.py
git commit -m "feat: store private crawler observations"
```

## Task 3: Enforce robots, access approval, and polite request policy

**Files:**

- Create: `scripts/catalog/crawler/access.py`
- Create: `tests/crawler/test_access.py`

- [ ] **Step 1: Write failing access tests**

Create `tests/crawler/test_access.py`:

```python
from scripts.catalog.crawler.access import AccessDecision, decide_access, retry_delay_seconds


def test_denied_robots_never_becomes_fetch_eligible() -> None:
    decision = decide_access(
        robots_text="User-agent: *\nDisallow: /\n",
        url="https://supplier.example/products/planner",
        access_review_approved=True,
    )

    assert decision == AccessDecision.ROBOTS_DISALLOWED


def test_missing_human_access_review_blocks_fetch_even_when_robots_allows() -> None:
    decision = decide_access(
        robots_text="User-agent: *\nAllow: /\n",
        url="https://supplier.example/products/planner",
        access_review_approved=False,
    )

    assert decision == AccessDecision.ACCESS_NOT_APPROVED


def test_retry_after_takes_priority_over_exponential_backoff() -> None:
    assert retry_delay_seconds(attempt=1, retry_after="7") == 7.0
    assert retry_delay_seconds(attempt=2, retry_after=None) == 2.0
```

- [ ] **Step 2: Verify red**

Run:

```powershell
py -m pytest tests/crawler/test_access.py -q
```

Expected: FAIL because `access.py` does not exist.

- [ ] **Step 3: Implement the access gate**

Implement `AccessDecision` as a `StrEnum` with `ALLOWED`, `ROBOTS_DISALLOWED`, `ROBOTS_UNKNOWN`, and `ACCESS_NOT_APPROVED`. Use `urllib.robotparser.RobotFileParser` for path-specific decisions, never a permissive regex. `decide_access` must return `ROBOTS_UNKNOWN` when robots text is unavailable or unparsable. `retry_delay_seconds` must accept only a non-negative numeric `Retry-After`; otherwise return `min(2 ** (attempt - 1), 30)`.

- [ ] **Step 4: Verify green**

Run:

```powershell
py -m pytest tests/crawler/test_access.py -q
```

Expected: three passing tests.

- [ ] **Step 5: Commit only after explicit authorization**

```powershell
git add scripts/catalog/crawler/access.py tests/crawler/test_access.py
git commit -m "feat: enforce crawler access policy"
```

## Task 4: Parse only explicit product facts and reject incomplete records

**Files:**

- Create: `scripts/catalog/crawler/parser.py`
- Create: `scripts/catalog/crawler/normalize.py`
- Create: `tests/crawler/test_parser.py`
- Create: `tests/crawler/fixtures/product-page.html`
- Create: `tests/crawler/fixtures/incomplete-product-page.html`

- [ ] **Step 1: Write failing extraction and completeness tests**

Create `tests/crawler/test_parser.py`:

```python
from pathlib import Path

from scripts.catalog.crawler.normalize import evaluate_completeness
from scripts.catalog.crawler.parser import parse_product_page


def test_extracts_explicit_sku_specs_price_and_variants() -> None:
    html = Path("tests/crawler/fixtures/product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/planner", html)

    assert product.sku.value == "PLAN-001"
    assert product.price.value == 24.99
    assert product.specifications["dimensions"].value == "12 x 9 in"
    assert product.variants[0].sku.value == "PLAN-001-BLUE"
    assert evaluate_completeness(product).reasons == ()


def test_rejects_page_without_an_identifier_or_concrete_specification() -> None:
    html = Path("tests/crawler/fixtures/incomplete-product-page.html").read_text(encoding="utf-8")
    product = parse_product_page("https://supplier.example/products/incomplete", html)

    assert set(evaluate_completeness(product).reasons) >= {"missing-identifier", "missing-specification"}
```

- [ ] **Step 2: Verify red**

Run:

```powershell
py -m pytest tests/crawler/test_parser.py -q
```

Expected: FAIL because parsing and completeness modules do not exist.

- [ ] **Step 3: Add explicit-only parsing**

Implement parsing order: JSON-LD `Product` and `Offer` first; then static HTML elements with product schema, `sku`, `mpn`, `gtin`, `price`, `priceCurrency`, `description`, `image`, and table/list labels for specifications. Never infer missing supplier facts.

Use these concrete normalization rules:

```python
IDENTIFIER_KEYS = ("sku", "mpn", "gtin", "gtin13", "gtin14", "upc")
SPECIFICATION_KEYS = ("dimensions", "material", "capacity", "package quantity", "quantity", "use")
LAUNCH_CATEGORIES = {
    "teacher-planners", "classroom-labels", "dry-erase-tools",
    "classroom-organization", "bulletin-board-kits",
}
```

`evaluate_completeness` must add stable reasons for `missing-title`, `missing-brand`, `missing-identifier`, `missing-specification`, `missing-price`, `missing-currency`, `unknown-category`, and `unknown-audience`. The parser may create an internal candidate ID only with `Provenance.GENERATED`; parsed facts must be `Provenance.OBSERVED`.

- [ ] **Step 4: Verify green**

Run:

```powershell
py -m pytest tests/crawler/test_parser.py -q
```

Expected: two passing tests.

- [ ] **Step 5: Commit only after explicit authorization**

```powershell
git add scripts/catalog/crawler/parser.py scripts/catalog/crawler/normalize.py tests/crawler/test_parser.py tests/crawler/fixtures
git commit -m "feat: parse complete public product facts"
```

## Task 5: Quarantine only high-quality, non-suspect images

**Files:**

- Create: `scripts/catalog/crawler/images.py`
- Create: `tests/crawler/test_images.py`

- [ ] **Step 1: Write failing image-gate tests**

Create `tests/crawler/test_images.py`:

```python
from io import BytesIO

from PIL import Image

from scripts.catalog.crawler.images import audit_image_bytes


def png_bytes(size: tuple[int, int]) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, "white").save(buffer, format="PNG")
    return buffer.getvalue()


def test_rejects_low_resolution_image() -> None:
    result = audit_image_bytes(png_bytes((800, 800)), "https://supplier.example/image.png")

    assert "image-too-small" in result.reasons


def test_rejects_suspected_watermark_url_before_quarantine() -> None:
    result = audit_image_bytes(png_bytes((1600, 1600)), "https://supplier.example/watermarked-preview.png")

    assert "suspected-watermark" in result.reasons


def test_accepts_large_plain_image_with_hashes() -> None:
    result = audit_image_bytes(png_bytes((1600, 1600)), "https://supplier.example/product.png")

    assert result.accepted is True
    assert len(result.sha256) == 64
    assert result.perceptual_hash
```

- [ ] **Step 2: Verify red**

Run:

```powershell
py -m pytest tests/crawler/test_images.py -q
```

Expected: FAIL because `images.py` does not exist.

- [ ] **Step 3: Implement conservative image inspection**

`audit_image_bytes` must reject files over 6 MB, unsupported/corrupt formats, images below a 1,200px shortest edge or 2MP, and source URLs containing `watermark`, `watermarked`, `sample`, `preview`, or `copyright` as path tokens. Compute SHA-256 and `imagehash.phash` only after Pillow verifies the image.

Add `quarantine_image` that writes only accepted bytes to `data/candidates/media-quarantine/<candidate-id>/<sha256>.<suffix>` through a temporary sibling file and `Path.replace()`. It must retain URL, content type, dimensions, timestamps, hashes, and `unverified` rights metadata in the observation. It must delete temporary input files on every rejection path. Do not alter, crop, de-watermark, or upscale images.

- [ ] **Step 4: Verify green**

Run:

```powershell
py -m pytest tests/crawler/test_images.py -q
```

Expected: three passing tests.

- [ ] **Step 5: Commit only after explicit authorization**

```powershell
git add scripts/catalog/crawler/images.py tests/crawler/test_images.py
git commit -m "feat: quarantine audited crawler images"
```

## Task 6: Orchestrate bounded crawling, category quotas, and private reports

**Files:**

- Create: `scripts/catalog/crawler/engine.py`
- Create: `scripts/catalog/crawler/cli.py`
- Create: `tests/crawler/test_engine.py`

- [ ] **Step 1: Write failing quota and domain-expansion tests**

Create `tests/crawler/test_engine.py`:

```python
from scripts.catalog.crawler.engine import CrawlEngine, DomainSeed
from scripts.catalog.crawler.models import CrawlStatus, ProductObservation, RunLimits


class FakeFetcher:
    def __init__(self, observations: list[ProductObservation]) -> None:
        self.observations = observations

    def iter_observations(self, seed: DomainSeed):
        yield from self.observations


def observation(category: str, complete: bool, index: int) -> ProductObservation:
    return ProductObservation(
        source_url=f"https://supplier.example/products/{category}-{index}",
        status=CrawlStatus.FETCHED if complete else CrawlStatus.REJECTED,
        reasons=() if complete else ("missing-specification",),
        category=category,
        complete=complete,
    )


def test_stops_a_category_after_twenty_complete_candidates(tmp_path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([observation("teacher-planners", True, index) for index in range(25)]),
        limits=RunLimits(max_domains=1, max_product_pages=30),
    )

    report = engine.run([DomainSeed("https://supplier.example", access_review_approved=True)])

    assert report.category_counts["teacher-planners"] == 20
    assert report.fetched_product_pages == 20


def test_reports_shortfall_without_filling_from_incomplete_products(tmp_path) -> None:
    engine = CrawlEngine(
        store_path=tmp_path / "crawler.sqlite3",
        fetcher=FakeFetcher([observation("classroom-labels", False, index) for index in range(30)]),
        limits=RunLimits(max_domains=1, max_product_pages=30),
    )

    report = engine.run([DomainSeed("https://supplier.example", access_review_approved=True)])

    assert report.category_counts["classroom-labels"] == 0
    assert report.shortfalls["classroom-labels"] == 20
    assert report.rejection_summary["missing-specification"] == 30
```

- [ ] **Step 2: Verify red**

Run:

```powershell
py -m pytest tests/crawler/test_engine.py -q
```

Expected: FAIL because `CrawlEngine` and `DomainSeed` do not exist.

- [ ] **Step 3: Implement bounded orchestration**

Before implementing the engine, extend `ProductObservation` with `category: str | None = None` and `complete: bool = False` as shown in Task 2. The engine takes a fetcher exposing `iter_observations(seed: DomainSeed) -> Iterator[ProductObservation]`; production wiring may adapt that interface to access, parser, normalization, and image modules, while tests remain fully local.

`CrawlEngine.run` must:

1. enqueue seed domains and discovered related domains only after relevance filtering;
2. check access before every domain fetch;
3. fetch only public sitemap, category, and product URLs allowed by robots and approved access;
4. use the parser, completeness gate, duplicate key, and image gate;
5. count a category only after all required facts and three accepted images exist;
6. stop individual categories at 20 complete candidates;
7. stop at 50 domains or 5,000 product pages;
8. write `crawl-report.json` and `crawl-observations.jsonl` atomically; and
9. never call the TypeScript publish script or write to `src/data/catalog.ts`.

The CLI must require an explicit input file:

```powershell
py -m scripts.catalog.crawler.cli --seeds data/candidates/crawl-seeds.json --output data/candidates
```

`crawl-seeds.json` must include `origin`, `accessReviewApproved`, `source`, and access evidence. Missing approval must generate private `access-not-approved` observations rather than a fetch.

- [ ] **Step 4: Verify green**

Run:

```powershell
py -m pytest tests/crawler/test_engine.py -q
```

Expected: two passing tests with no network activity.

- [ ] **Step 5: Commit only after explicit authorization**

```powershell
git add scripts/catalog/crawler/engine.py scripts/catalog/crawler/cli.py tests/crawler/test_engine.py
git commit -m "feat: add bounded private catalog crawl"
```

## Task 7: Preserve provenance through the TypeScript publication gate

**Files:**

- Modify: `src/catalog/candidate-schema.ts`
- Modify: `src/catalog/publish-candidates.ts`
- Modify: `tests/catalog-publication.test.ts`

- [ ] **Step 1: Write failing provenance publication tests**

Append to `tests/catalog-publication.test.ts`:

```ts
it("rejects generated values for required supplier facts", () => {
  const result = evaluateCandidate({
    ...approved,
    provenance: {
      sku: "generated",
      price: "observed",
      title: "observed",
      specifications: "observed",
    },
  });

  expect(result.ok).toBe(false);
  expect(result.reasons).toContain("Required supplier facts cannot be generated");
});
```

- [ ] **Step 2: Verify red**

Run:

```powershell
npx vitest run tests/catalog-publication.test.ts
```

Expected: FAIL because provenance is ignored.

- [ ] **Step 3: Add provenance to the private schema and gate**

Add optional `provenance` to `candidateSchema`:

```ts
provenance: z.object({
  title: z.enum(["observed", "normalized", "derived", "generated"]),
  sku: z.enum(["observed", "normalized", "derived", "generated"]),
  price: z.enum(["observed", "normalized", "derived", "generated"]),
  specifications: z.enum(["observed", "normalized", "derived", "generated"]),
}).optional(),
```

In `evaluateCandidate`, reject any candidate whose required-fact provenance is `generated`; reject `derived` SKU, price, or specification values; permit `normalized` only for formatting after an `observed` value is retained in `rawFacts`.

- [ ] **Step 4: Verify green**

Run:

```powershell
npx vitest run tests/catalog-publication.test.ts tests/catalog.test.ts tests/compliance.test.ts
```

Expected: all catalog tests pass and generated facts remain blocked.

- [ ] **Step 5: Commit only after explicit authorization**

```powershell
git add src/catalog/candidate-schema.ts src/catalog/publish-candidates.ts tests/catalog-publication.test.ts
git commit -m "feat: gate generated crawler facts"
```

## Task 8: Document operations and run full verification

**Files:**

- Modify: `data/candidates/README.md`
- Modify: `package.json`
- Modify: `requirements-crawler.txt`

- [ ] **Step 1: Write a failing command-integration expectation**

Add to `tests/crawler/test_environment.py`:

```python
import json
from pathlib import Path


def test_package_exposes_private_crawler_commands() -> None:
    scripts = json.loads(Path("package.json").read_text(encoding="utf-8"))["scripts"]

    assert scripts["catalog:crawl"] == "py -m scripts.catalog.crawler.cli"
    assert "test:crawler" in scripts
```

- [ ] **Step 2: Verify red if command wiring is incomplete**

Run:

```powershell
py -m pytest tests/crawler/test_environment.py -q
```

Expected: FAIL until the exact command names exist.

- [ ] **Step 3: Document safe operation and complete command wiring**

Update `data/candidates/README.md` with:

```text
1. Prepare a private crawl-seeds.json with explicit access approval and evidence.
2. Run npm run catalog:crawl -- --seeds data/candidates/crawl-seeds.json --output data/candidates.
3. Review crawl-report.json and quarantined media before creating reviewed.json.
4. Run npm run catalog:publish only after named human rights review.
5. Never copy crawler media into public/ or src/data/catalog.ts automatically.
```

Update `verify` in `package.json` to run `npm run test:crawler` before TypeScript tests only after `requirements-crawler.txt` has been installed in the environment. Keep external crawling out of `verify`.

- [ ] **Step 4: Run all crawler and storefront verification**

Run:

```powershell
py -m pytest tests/crawler -q
npx vitest run tests/catalog-publication.test.ts tests/catalog.test.ts tests/compliance.test.ts
npm run catalog:validate
npm run lint
npm run typecheck
npm run verify
```

Expected: crawler fixtures use no network; all existing public catalog checks still report exactly 100 products, 300 variants, and 5 categories; SSR verification remains dynamic Node.js.

- [ ] **Step 5: Commit only after explicit authorization**

```powershell
git add data/candidates/README.md package.json requirements-crawler.txt tests/crawler
git commit -m "docs: document private catalog crawler operations"
```

## Plan self-review

- Spec coverage: Tasks 1–8 cover private-only crawling, automatic related-domain discovery, robots/access gates, limits, factual completeness, variants, image quarantine, provenance, SQLite resume, reports, testing, and the unchanged public catalog.
- Safety: no task bypasses access controls, CAPTCHAs, robots, rate limits, watermarks, or rights review; no task starts a real crawl without an explicit approved seed file.
- TDD: every behavior begins with a focused failing test and a red verification command before implementation.
- Authorization: all commit commands are conditional because the user has not authorized commits.
