import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { CatalogRepository, CatalogSearchInput, Product } from "@/commerce/types";
import { categories, products } from "@/data/catalog";

function lowestPrice(product: Product) {
  return Math.min(...product.variants.map((variant) => variant.price));
}

function storefrontProduct(product: Product): Product {
  if (product.complianceClassification !== "local-candidate-preview") return product;
  const title = product.title.replace(/[®™℠]/g, "").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s{2,}/g, " ").trim();
  return {
    ...product,
    title,
    eyebrow: "For teachers",
    description: "A practical classroom essential for everyday teaching routines. Review the specifications and images to choose the right fit for your space.",
    tags: product.tags.filter((tag) => tag !== "local-preview" && tag !== "supplier-candidate"),
    options: [{ name: "Format", values: ["Standard"] }],
    variants: product.variants.map((variant) => ({ ...variant, title: "Standard", inventoryStatus: "in-stock", optionValues: { Format: "Standard" } })),
    media: product.media.map((media, index) => ({ ...media, altText: `${title} product image ${index + 1}` })),
    complianceClassification: "adult-educator",
  };
}

async function activeProducts(): Promise<Product[]> {
  if (process.env.CLASSWELL_LOCAL_CANDIDATE_PREVIEW !== "1") return products;
  try {
    const document = JSON.parse(await readFile(join(process.cwd(), "data", "candidates", "local-preview-catalog.json"), "utf8")) as { products?: unknown };
    return Array.isArray(document.products) ? (document.products as Product[]).map(storefrontProduct) : products;
  } catch {
    return products;
  }
}

class LocalCatalogRepository implements CatalogRepository {
  async getCategories() {
    return structuredClone(categories);
  }

  async search(input: CatalogSearchInput = {}) {
    const query = input.query?.trim().toLowerCase();
    let items = (await activeProducts()).filter((product) => {
      const haystack = `${product.title} ${product.description} ${product.tags.join(" ")}`.toLowerCase();
      const prices = product.variants.map((variant) => variant.price);
      return (!query || haystack.includes(query))
        && (!input.category || product.category === input.category)
        && (input.priceMin === undefined || Math.max(...prices) >= input.priceMin)
        && (input.priceMax === undefined || Math.min(...prices) <= input.priceMax)
        && (!input.tags?.length || input.tags.every((tag) => product.tags.includes(tag)))
        && (!input.inStock || product.variants.some((variant) => variant.inventoryStatus !== "out-of-stock"));
    });

    if (input.sort === "price-asc") items = items.toSorted((a, b) => lowestPrice(a) - lowestPrice(b));
    if (input.sort === "price-desc") items = items.toSorted((a, b) => lowestPrice(b) - lowestPrice(a));
    if (input.sort === "title") items = items.toSorted((a, b) => a.title.localeCompare(b.title));

    return { items: structuredClone(items), total: items.length, filters: { categories: structuredClone(categories), priceRange: [9.99, 79.99] as [number, number] } };
  }

  async getProduct(handle: string) {
    return structuredClone((await activeProducts()).find((product) => product.handle === handle) ?? null);
  }

  async getRelated(product: Product, limit = 4) {
    return structuredClone((await activeProducts()).filter((item) => item.category === product.category && item.id !== product.id).slice(0, limit));
  }
}

export const localCatalogRepository: CatalogRepository = new LocalCatalogRepository();
