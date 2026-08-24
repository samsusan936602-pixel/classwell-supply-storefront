import { Suspense } from "react";

import { CatalogBrowser } from "@/components/catalog-browser";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";

export const metadata = { title: "All classroom supplies" };

export default async function ShopPage() {
  const [result, categories] = await Promise.all([localCatalogRepository.search(), localCatalogRepository.getCategories()]);
  return <><section className="container-shell py-16 sm:py-24"><p className="eyebrow text-[var(--coral)]">The full classroom system</p><div className="mt-4 grid gap-6 lg:grid-cols-[1fr_.5fr] lg:items-end"><h1 className="headline">100 tools for less setup.</h1><p className="lede">Plan, label, repeat, sort, and display. Every launch item is positioned for adult educator use.</p></div></section><Suspense fallback={<div className="container-shell py-20">Preparing the catalog…</div>}><CatalogBrowser products={result.items} categories={categories} /></Suspense></>;
}
