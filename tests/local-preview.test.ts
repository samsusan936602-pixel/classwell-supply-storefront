import { describe, expect, it } from "vitest";

import { buildLocalPreviewProducts, selectLatestCompleteObservations } from "@/catalog/local-preview";

describe("local candidate preview import", () => {
  it("converts complete crawl observations into non-purchasable local preview products", () => {
    const [product] = buildLocalPreviewProducts([
      {
        complete: true,
        source_url: "https://supplier.example/products/plan-book",
        title: { value: "Verified Plan Book" },
        sku: { value: "PLAN-001" },
        brand: { value: "Example Education" },
        price: { value: 19.99 },
        currency: { value: "USD" },
        category: { value: "teacher-planners" },
        specifications: { pages: { value: "128" } },
        image_urls: [
          "https://supplier.example/images/plan-1.jpg",
          "https://supplier.example/images/plan-2.jpg",
          "https://supplier.example/images/plan-3.jpg",
        ],
      },
    ]);

    expect(product).toMatchObject({
      handle: "preview-plan-001",
      title: "Verified Plan Book",
      category: "teacher-planners",
      specs: { pages: "128" },
      sourceMetadata: { sourceType: "supplier-feed", sourceUrl: "https://supplier.example/products/plan-book" },
    });
    expect(product?.variants[0]).toMatchObject({ sku: "PLAN-001", price: 19.99, inventoryStatus: "out-of-stock" });
    expect(product?.media).toHaveLength(3);
    expect(product?.media.every((item) => item.rightsStatus === "unverified")).toBe(true);
  });

  it("uses the latest complete observation for each SKU", () => {
    const old = { complete: true, sku: { value: "PLAN-001" }, title: { value: "Old title" } };
    const current = { complete: true, sku: { value: "PLAN-001" }, title: { value: "Current title" } };

    expect(selectLatestCompleteObservations([[old], [current]])).toEqual([current]);
  });

  it("keeps only the sharpest rendition of each image and limits the gallery to five images", () => {
    const [product] = buildLocalPreviewProducts([
      {
        complete: true,
        source_url: "https://supplier.example/products/board",
        title: { value: "Preview Board" },
        sku: { value: "BOARD-001" },
        price: { value: 24.99 },
        currency: { value: "USD" },
        category: { value: "dry-erase-tools" },
        image_urls: [
          "https://cdn.example/images/100Wx100H/board.jpg",
          "https://cdn.example/images/645Wx645H/board.jpg",
          "https://cdn.example/images/1190Wx1190H/board.jpg",
          "https://cdn.example/images/515x515/board-detail.jpg",
          "https://cdn.example/images/1000x1000/board-detail.jpg",
          "https://cdn.example/images/1000x1000/board-in-use.jpg",
          "https://cdn.example/images/1000x1000/board-back.jpg",
          "https://cdn.example/images/1000x1000/board-angle.jpg",
          "https://cdn.example/images/1000x1000/board-close-up.jpg",
        ],
      },
    ]);

    expect(product?.media).toHaveLength(5);
    expect(product?.media.map((item) => item.url)).toEqual([
      "https://cdn.example/images/1190Wx1190H/board.jpg",
      "https://cdn.example/images/1000x1000/board-detail.jpg",
      "https://cdn.example/images/1000x1000/board-in-use.jpg",
      "https://cdn.example/images/1000x1000/board-back.jpg",
      "https://cdn.example/images/1000x1000/board-angle.jpg",
    ]);
  });

  it("cleans supplier branding and encoded entities from preview copy", () => {
    const [product] = buildLocalPreviewProducts([
      {
        complete: true,
        source_url: "https://supplier.example/products/boards",
        title: { value: "Really Good Stuff® Mini Non-Magnetic 9&#034;x 6&#034; Dry Erase Boards &amp; Markers - Set Of 12" },
        sku: { value: "BOARD-002" },
        brand: { value: "Really Good Stuff®" },
        price: { value: 34.99 },
        currency: { value: "USD" },
        category: { value: "dry-erase-tools" },
        image_urls: [
          "https://supplier.example/images/board-1.jpg",
          "https://supplier.example/images/board-2.jpg",
          "https://supplier.example/images/board-3.jpg",
        ],
      },
    ]);

    expect(product?.title).toBe('Mini Non-Magnetic 9" × 6" Dry Erase Boards & Markers (Set of 12)');
    expect(product?.description).not.toContain("Really Good Stuff");
    expect(product?.description).not.toMatch(/&(?:#\d+|[a-z]+);/i);
  });

  it("excludes known supplier safety cards and never reuses a product image across preview products", () => {
    const products = buildLocalPreviewProducts([
      {
        complete: true,
        source_url: "https://supplier.example/products/first",
        title: { value: "First Board" },
        sku: { value: "BOARD-003" },
        price: { value: 24.99 },
        currency: { value: "USD" },
        category: { value: "dry-erase-tools" },
        image_urls: [
          "https://dmzn2b8hkpq8b.cloudfront.net/images/products/1000x1000/S812459.jpg",
          "https://dmzn2b8hkpq8b.cloudfront.net/images/products/1000x1000/S812459_0.jpg",
          "https://dmzn2b8hkpq8b.cloudfront.net/images/products/1000x1000/S814859_0.jpg",
          "https://supplier.example/images/first-detail.jpg",
          "https://supplier.example/images/first-back.jpg",
        ],
      },
      {
        complete: true,
        source_url: "https://supplier.example/products/second",
        title: { value: "Second Board" },
        sku: { value: "BOARD-004" },
        price: { value: 29.99 },
        currency: { value: "USD" },
        category: { value: "dry-erase-tools" },
        image_urls: [
          "https://dmzn2b8hkpq8b.cloudfront.net/images/products/1000x1000/S812459.jpg",
          "https://supplier.example/images/second-detail.jpg",
          "https://supplier.example/images/second-back.jpg",
          "https://supplier.example/images/second-in-use.jpg",
        ],
      },
    ]);

    expect(products).toHaveLength(2);
    expect(products[0]?.media.map((item) => item.url)).not.toContain("https://dmzn2b8hkpq8b.cloudfront.net/images/products/1000x1000/S812459_0.jpg");
    expect(products[0]?.media.map((item) => item.url)).not.toContain("https://dmzn2b8hkpq8b.cloudfront.net/images/products/1000x1000/S814859_0.jpg");
    expect(products[0]?.media).toHaveLength(3);
    expect(products[1]?.media.map((item) => item.url)).not.toContain("https://dmzn2b8hkpq8b.cloudfront.net/images/products/1000x1000/S812459.jpg");
    expect(new Set(products.flatMap((product) => product.media.map((item) => item.url))).size).toBe(6);
  });
});
