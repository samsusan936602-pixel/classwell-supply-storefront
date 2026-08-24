# Really Good Stuff Candidate Recovery Design

## Goal

Recover complete, private candidate observations from the approved Really Good Stuff supplier without relaxing factual completeness, image quality, price, access, or publication boundaries.

## Decisions

- Parse only explicit product-gallery media URLs.  In addition to JSON-LD and itemprop media, accept absolute `src` and `data-zoom-image` values from gallery images identified by the `focused-image` class.  Do not rewrite thumbnail URLs or construct image URLs.
- Treat an explicit item count in the supplier product title as a package-quantity specification.  Support `set of N` and an item count followed by up to two descriptive words and a recognized product noun, such as `1 dry erase board` or `50 magnets`.  Keep the supplier title as the evidence source.
- Keep the existing completeness rule: a candidate still needs at least one observed specification, and image acceptance still requires three audited images at least 400 by 400 pixels and 400,000 pixels total.
- Discover URLs only from the approved supplier's public category pages.  Space category requests by at least 15 seconds after a 403 response and record a failed category request rather than retrying it in the same run.
- Retain outputs only under `data/candidates`; never invoke a publication command or write to `src` or `public`.

## Data Flow

`approved category page -> explicit product URL list -> fresh browser context product page -> parser -> completeness -> image audit -> private SQLite/JSONL/quarantine`

The parser remains supplier-neutral.  The gallery selector is limited to an explicit class present in the supplied HTML, and quantity extraction preserves observed provenance.  The discovery script validates each URL shape before it is added to the approved seed file.

## Verification

Regression tests must first fail for focused-image `src` extraction and descriptive title quantities.  Targeted parser and image tests run after each minimal fix, followed by the complete Python and Vitest suites.  A post-fix browser probe must demonstrate three 645 by 645 images accepted for the known product page.  The crawl report, rather than an assumed outcome, is the source of truth for category shortfalls.
