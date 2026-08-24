"use client";

import { Funnel, MagnifyingGlass, X } from "@phosphor-icons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { ProductCard } from "@/components/product-card";
import type { Category, CategoryHandle, Product } from "@/commerce/types";

export function CatalogBrowser({ products, categories, fixedCategory }: { products: Product[]; categories: Category[]; fixedCategory?: CategoryHandle }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const query = params.get("q") ?? "";
  const category = fixedCategory ?? (params.get("category") as CategoryHandle | null) ?? undefined;
  const sort = params.get("sort") ?? "featured";
  const maxPrice = Number(params.get("max") ?? 80);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  }

  const visible = useMemo(() => {
    let items = products.filter((product) => {
      const text = `${product.title} ${product.description} ${product.tags.join(" ")}`.toLowerCase();
      return (!query || text.includes(query.toLowerCase()))
        && (!category || product.category === category)
        && product.variants.some((variant) => variant.price <= maxPrice);
    });
    if (sort === "price-asc") items = items.toSorted((a, b) => a.variants[0].price - b.variants[0].price);
    if (sort === "price-desc") items = items.toSorted((a, b) => b.variants[0].price - a.variants[0].price);
    if (sort === "title") items = items.toSorted((a, b) => a.title.localeCompare(b.title));
    return items;
  }, [products, query, category, maxPrice, sort]);

  const controls = <div className="grid gap-6">
    {!fixedCategory && <fieldset><legend className="eyebrow">Category</legend><div className="mt-4 grid gap-2"><label className="flex items-center gap-2 text-sm"><input type="radio" name="category" checked={!category} onChange={() => update("category", "")} /> All classroom supplies</label>{categories.map((item) => <label key={item.handle} className="flex items-center gap-2 text-sm"><input type="radio" name="category" checked={category === item.handle} onChange={() => update("category", item.handle)} /> {item.name}</label>)}</div></fieldset>}
    <label className="label"><span className="eyebrow">Maximum price · ${maxPrice}</span><input type="range" min="10" max="80" value={maxPrice} onChange={(event) => update("max", event.target.value)} className="accent-[var(--coral)]" /></label>
    <div><p className="eyebrow">Useful details</p><ul className="mt-4 grid gap-2 text-sm text-[var(--ink-muted)]"><li>Adult-educator supplies only</li><li>USD prices from $9.99–79.99</li><li>Variant-level SKU and inventory</li></ul></div>
  </div>;

  return <div className="container-shell pb-24">
    <div className="mb-8 flex flex-col gap-3 border-y border-[var(--border)] py-4 sm:flex-row sm:items-center sm:justify-between">
      <label className="relative w-full max-w-md"><span className="sr-only">Search products</span><MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2" size={18} /><input className="field pl-10" value={query} onChange={(event) => update("q", event.target.value)} placeholder="Search planners, labels, storage…" /></label>
      <div className="flex gap-2"><button className="button-secondary lg:hidden" onClick={() => setFiltersOpen(true)}><Funnel size={18} /> Filters</button><label className="label min-w-48"><span className="sr-only">Sort products</span><select className="field" value={sort} onChange={(event) => update("sort", event.target.value)}><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="title">Title</option></select></label></div>
    </div>
    <div className="grid gap-10 lg:grid-cols-[230px_1fr]"><aside className="hidden lg:block">{controls}</aside><div><p className="mb-6 text-sm font-bold">{visible.length} tools for the work ahead</p>{visible.length ? <div className="grid gap-x-5 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">{visible.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="rounded-[14px] bg-[var(--white)] p-12 text-center"><h2 className="text-2xl font-black tracking-tight">No exact match.</h2><p className="mt-2 text-[var(--ink-muted)]">Raise the price range or clear a filter.</p></div>}</div></div>
    {filtersOpen && <div className="fixed inset-0 z-[80] bg-[var(--forest)]/40" data-lock-scroll="true"><aside className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-[18px] bg-[var(--paper)] p-6"><div className="mb-7 flex items-center justify-between"><h2 className="text-xl font-black">Filter the catalog</h2><button className="grid size-11 place-items-center" onClick={() => setFiltersOpen(false)} aria-label="Close filters"><X size={24} /></button></div>{controls}<button className="button-primary mt-8 w-full" onClick={() => setFiltersOpen(false)}>Show {visible.length} products</button></aside></div>}
  </div>;
}
