import Image from "next/image";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/product-card";
import { ProductPurchase } from "@/components/product-purchase";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";

export default async function ProductPage({ params }: { params: Promise<{ handle: string }> }) {
  const product = await localCatalogRepository.getProduct((await params).handle);
  if (!product) notFound();
  const related = await localCatalogRepository.getRelated(product, 4);
  return <>
    <section className="container-shell grid gap-12 py-12 lg:grid-cols-[1.12fr_.88fr] lg:py-20">
      <div className="grid gap-4 sm:grid-cols-2"><div className="relative aspect-[4/5] overflow-hidden rounded-[14px] bg-[var(--paper-2)] sm:col-span-2"><Image src={product.media[0].url} alt={product.media[0].altText} fill priority unoptimized sizes="(max-width: 1024px) 94vw, 55vw" className="object-cover" /></div>{product.media.slice(1).map((media) => <div key={media.id} className="relative aspect-square overflow-hidden rounded-[14px] bg-[var(--paper-2)]"><Image src={media.url} alt={media.altText} fill unoptimized sizes="(max-width: 700px) 94vw, 28vw" className="object-cover" /></div>)}</div>
      <div className="lg:sticky lg:top-28 lg:self-start"><ProductPurchase product={product} /></div>
    </section>
    <section className="container-shell grid gap-10 border-y border-[var(--border)] py-14 lg:grid-cols-2"><div><p className="eyebrow text-[var(--coral)]">Specifications</p><dl className="mt-7 grid gap-0">{Object.entries(product.specs).map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-[var(--border)] py-4"><dt className="text-[var(--ink-muted)]">{label}</dt><dd className="font-bold">{value}</dd></div>)}</dl></div><div><p className="eyebrow text-[var(--coral)]">Use & care</p><div className="mt-7 grid gap-5 text-sm leading-7 text-[var(--ink-muted)]"><p>Intended as a general-use classroom supply selected and managed by adult educators. It is not marketed as a children’s toy.</p><p>Review the material and mounting details before use. Keep small components and packaging under adult control. Follow local classroom and facilities guidance.</p><p>Use the product images and specifications together when planning your classroom setup.</p></div></div></section>
    <section className="container-shell py-24"><p className="eyebrow text-[var(--coral)]">Keep the system moving</p><h2 className="headline mt-4">Related classroom tools.</h2><div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{related.map((item) => <ProductCard key={item.id} product={item} />)}</div></section>
  </>;
}
