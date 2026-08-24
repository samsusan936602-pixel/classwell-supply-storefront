import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CatalogBrowser } from "@/components/catalog-browser";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";
import type { CategoryHandle } from "@/commerce/types";

export default async function CollectionPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const categories = await localCatalogRepository.getCategories();
  const category = categories.find((item) => item.handle === handle);
  if (!category) notFound();
  const result = await localCatalogRepository.search({ category: category.handle });
  return <><section className="container-shell grid gap-8 py-16 sm:py-24 lg:grid-cols-[1.1fr_.9fr] lg:items-end"><div><p className="eyebrow text-[var(--coral)]">{category.shortName} the workflow</p><h1 className="headline mt-4">{category.name}</h1></div><p className="lede max-w-xl">{category.description} Explore 20 teacher-focused options with clear variants and specs.</p></section><Suspense fallback={<div className="container-shell py-20">Preparing this collection…</div>}><CatalogBrowser products={result.items} categories={categories} fixedCategory={category.handle as CategoryHandle} /></Suspense></>;
}
