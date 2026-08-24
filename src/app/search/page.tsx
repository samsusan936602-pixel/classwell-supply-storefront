import { Suspense } from "react";

import { CatalogBrowser } from "@/components/catalog-browser";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";

export const metadata = { title: "Search" };

export default async function SearchPage() {
  const [result, categories] = await Promise.all([localCatalogRepository.search(), localCatalogRepository.getCategories()]);
  return <><section className="container-shell py-14"><p className="eyebrow text-[var(--coral)]">Find the next useful thing</p><h1 className="headline mt-4">Search the worktable.</h1></section><Suspense fallback={<div className="container-shell py-20">Opening the catalog…</div>}><CatalogBrowser products={result.items} categories={categories} /></Suspense></>;
}
