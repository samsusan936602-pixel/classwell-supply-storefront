import { describe, expect, it } from "vitest";

import { localCatalogRepository } from "@/commerce/local/catalog-repository";

describe("CatalogRepository", () => {
  it("searches and filters without exposing the raw catalog", async () => {
    const result = await localCatalogRepository.search({
      query: "planner",
      category: "teacher-planners",
      priceMax: 40,
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items.every((product) => product.category === "teacher-planners")).toBe(true);
    expect(result.items.every((product) => product.variants.some((variant) => variant.price <= 40))).toBe(true);
  });

  it("resolves a product and related products", async () => {
    const product = await localCatalogRepository.getProduct("undated-weekly-command-planner");
    expect(product?.variants[0]?.sku).toMatch(/^CW-PLN-/);
    const related = await localCatalogRepository.getRelated(product!, 4);
    expect(related).toHaveLength(4);
    expect(related.every((item) => item.category === product?.category)).toBe(true);
  });

  it("uses the prepared local catalog only when its local flag is enabled", async () => {
    const previous = process.env.CLASSWELL_LOCAL_CANDIDATE_PREVIEW;
    process.env.CLASSWELL_LOCAL_CANDIDATE_PREVIEW = "1";
    try {
      const result = await localCatalogRepository.search();
      expect(result.total).toBe(74);
      expect(result.items.every((product) => product.eyebrow === "For teachers")).toBe(true);
      expect(result.items.every((product) => product.variants[0]?.inventoryStatus === "in-stock")).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.CLASSWELL_LOCAL_CANDIDATE_PREVIEW;
      else process.env.CLASSWELL_LOCAL_CANDIDATE_PREVIEW = previous;
    }
  });
});
