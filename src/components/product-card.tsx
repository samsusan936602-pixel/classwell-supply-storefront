import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";

import type { Product } from "@/commerce/types";
import { formatMoney } from "@/lib/format";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const lowestVariant = product.variants.toSorted((a, b) => a.price - b.price)[0];
  return (
    <article className="group min-w-0">
      <Link href={`/products/${product.handle}`} className="block">
        <div className="relative aspect-[4/4.6] overflow-hidden rounded-[14px] bg-[var(--paper-2)]">
          <Image src={product.media[0].url} alt={product.media[0].altText} fill priority={priority} unoptimized sizes="(max-width: 700px) 86vw, (max-width: 1100px) 45vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.025]" />
          <span className="absolute left-3 top-3 rounded-full bg-[var(--paper)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.12em]">For teachers</span>
          <span className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-[var(--forest)] text-[var(--paper)] transition-transform duration-200 group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden="true"><ArrowUpRight size={18} weight="bold" /></span>
        </div>
        <div className="flex items-start justify-between gap-4 pt-4">
          <div><h3 className="font-bold leading-tight tracking-[-.02em]">{product.title}</h3><p className="mt-1 text-sm text-[var(--ink-muted)]">{product.eyebrow}</p></div>
          <p className="shrink-0 text-sm font-bold">{formatMoney(lowestVariant.price, lowestVariant.currency)}</p>
        </div>
      </Link>
    </article>
  );
}
