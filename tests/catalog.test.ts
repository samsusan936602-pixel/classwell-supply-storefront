import { describe, expect, it } from "vitest";

import { categories, products } from "@/data/catalog";

describe("published catalog", () => {
  it("contains exactly 100 adult-educator products balanced across five categories", () => {
    expect(products).toHaveLength(100);
    expect(categories).toHaveLength(5);

    for (const category of categories) {
      expect(products.filter((product) => product.category === category.handle)).toHaveLength(20);
    }

    for (const product of products) {
      expect(product.productAudience).toBe("adult-educator");
      expect(product.complianceClassification).not.toMatch(/toy|child/i);
      expect(product.variants.length).toBeGreaterThan(0);
      expect(product.media.length).toBeGreaterThanOrEqual(3);
      expect(product.media.every((media) => ["open-license", "original-generated", "licensed", "supplier-authorized"].includes(media.rightsStatus))).toBe(true);
      expect(Math.min(...product.variants.map((variant) => variant.price))).toBeGreaterThanOrEqual(9.99);
      expect(Math.max(...product.variants.map((variant) => variant.price))).toBeLessThanOrEqual(79.99);
    }
  });

  it("has unique product handles and variant SKUs", () => {
    expect(new Set(products.map((product) => product.handle)).size).toBe(products.length);
    const skus = products.flatMap((product) => product.variants.map((variant) => variant.sku));
    expect(new Set(skus).size).toBe(skus.length);
  });
});
