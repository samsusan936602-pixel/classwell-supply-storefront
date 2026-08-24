"use client";

import { Check, Minus, Plus, ShoppingBag } from "@phosphor-icons/react";
import { useState } from "react";

import type { Product } from "@/commerce/types";
import { formatMoney } from "@/lib/format";
import { useCartStore } from "@/stores/cart-store";

export function ProductPurchase({ product }: { product: Product }) {
  const [variantId, setVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const add = useCartStore((state) => state.add);
  const variant = product.variants.find((item) => item.id === variantId) ?? product.variants[0];
  const optionName = product.options[0]?.name ?? "Options";
  function addToCart() { add(product, variant, quantity); setAdded(true); window.setTimeout(() => setAdded(false), 1800); }
  return <div>
    <p className="eyebrow text-[var(--coral)]">{product.eyebrow}</p><h1 className="mt-4 max-w-[16ch] text-[clamp(2.1rem,4vw,4.5rem)] font-black leading-[.96] tracking-[-.055em]">{product.title}</h1><p className="mt-6 text-2xl font-black">{formatMoney(variant.price, variant.currency)}</p><p className="lede mt-6">{product.description}</p>
    <div className="mt-8"><div className="flex items-center justify-between"><span className="eyebrow">{optionName}</span><span className="text-xs text-[var(--ink-muted)]">SKU {variant.sku}</span></div><div className="mt-3 flex flex-wrap gap-2">{product.variants.map((item) => <button key={item.id} onClick={() => setVariantId(item.id)} className={`min-h-11 rounded-[9px] border px-4 text-sm font-bold ${item.id === variant.id ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--paper)]" : "border-[var(--border)] bg-[var(--white)]"}`}>{item.title}</button>)}</div></div>
    <div className="mt-7 flex gap-3"><div className="flex items-center rounded-[9px] border border-[var(--border)] bg-[var(--white)]"><button className="grid size-12 place-items-center" onClick={() => setQuantity(Math.max(1, quantity - 1))} aria-label="Decrease quantity"><Minus size={16} /></button><span className="min-w-10 text-center font-bold">{quantity}</span><button className="grid size-12 place-items-center" onClick={() => setQuantity(quantity + 1)} aria-label="Increase quantity"><Plus size={16} /></button></div><button className="button-coral flex-1" onClick={addToCart}>{added ? <><Check size={19} weight="bold" /> Added to worktable</> : <><ShoppingBag size={19} weight="bold" /> Add to worktable</>}</button></div>
    <ul className="mt-8 grid gap-3 border-y border-[var(--border)] py-6 text-sm"><li className="flex justify-between gap-4"><span className="text-[var(--ink-muted)]">Inventory</span><strong>{variant.inventoryStatus === "low-stock" ? "Low stock" : "In stock"}</strong></li><li className="flex justify-between gap-4"><span className="text-[var(--ink-muted)]">Audience</span><strong>Adult educators</strong></li><li className="flex justify-between gap-4"><span className="text-[var(--ink-muted)]">Shipping</span><strong>Free at $75</strong></li></ul>
  </div>;
}
