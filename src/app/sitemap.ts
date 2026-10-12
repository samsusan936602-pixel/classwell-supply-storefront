import type { MetadataRoute } from "next";

import { products, categories } from "@/data/catalog";
import { policies } from "@/data/policies";

const baseUrl = "https://adronlaveno.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = [
    "",
    "/shop",
    "/about",
    "/contact",
    "/faq",
    "/cart",
    "/checkout",
    "/search",
    "/account",
    "/account/login",
    "/account/register",
    "/account/forgot",
    "/policies",
    "/privacy-choices",
  ];

  const collectionPaths = categories.map((category) => `/collections/${category.handle}`);
  const policyPaths = Object.keys(policies).map((handle) => `/policies/${handle}`);
  const productPaths = products.map((product) => `/products/${product.handle}`);

  return [...staticPaths, ...collectionPaths, ...policyPaths, ...productPaths].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date("2026-08-26"),
    changeFrequency: path.startsWith("/products/") || path.startsWith("/collections/") ? "weekly" : "monthly",
    priority: path === "" ? 1 : path.startsWith("/products/") ? 0.7 : 0.8,
  }));
}
