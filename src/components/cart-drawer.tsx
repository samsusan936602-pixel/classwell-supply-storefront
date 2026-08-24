"use client";

import { Minus, Plus, ShoppingBag, Trash, X } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";

import { formatMoney } from "@/lib/format";
import { useCartStore } from "@/stores/cart-store";

export function CartDrawer() {
  const { lines, subtotal, currency, isOpen, close, setQuantity, remove } = useCartStore();
  if (!isOpen) return null;
  return <div className="fixed inset-0 z-[70]" data-lock-scroll="true"><button className="absolute inset-0 bg-[var(--forest)]/45 backdrop-blur-sm" onClick={close} aria-label="Close cart" /><aside role="dialog" aria-modal="true" aria-labelledby="cart-title" className="absolute right-0 top-0 flex h-full w-full max-w-[480px] flex-col bg-[var(--paper)] p-5 shadow-2xl sm:p-7">
    <div className="flex items-center justify-between"><div className="flex items-center gap-3"><ShoppingBag size={22} /><h2 id="cart-title" className="text-xl font-black tracking-[-.04em]">Your worktable</h2></div><button className="grid size-11 place-items-center" onClick={close} aria-label="Close cart"><X size={24} /></button></div>
    <div className="mt-7 flex-1 overflow-y-auto">{lines.length === 0 ? <div className="grid h-full place-content-center text-center"><p className="text-2xl font-bold tracking-tight">A clear surface.</p><p className="mt-2 text-sm text-[var(--ink-muted)]">Add tools when you are ready.</p><Link href="/shop" onClick={close} className="button-primary mt-6">Browse all supplies</Link></div> : <ul className="grid gap-5">{lines.map((line) => <li key={line.id} className="grid grid-cols-[84px_1fr] gap-4 border-b border-[var(--border)] pb-5"><div className="relative aspect-square overflow-hidden rounded-[10px]"><Image src={line.image} alt="" fill unoptimized sizes="84px" className="object-cover" /></div><div><div className="flex justify-between gap-3"><div><Link href={`/products/${line.productHandle}`} onClick={close} className="font-bold leading-tight">{line.title}</Link><p className="mt-1 text-xs text-[var(--ink-muted)]">{line.variant.title} · {line.variant.sku}</p></div><button aria-label={`Remove ${line.title}`} onClick={() => remove(line.id)}><Trash size={18} /></button></div><div className="mt-4 flex items-center justify-between"><div className="flex items-center rounded-lg border border-[var(--border)]"><button className="grid size-9 place-items-center" onClick={() => setQuantity(line.id, line.quantity - 1)} aria-label="Decrease quantity"><Minus size={14} /></button><span className="min-w-8 text-center text-sm font-bold">{line.quantity}</span><button className="grid size-9 place-items-center" onClick={() => setQuantity(line.id, line.quantity + 1)} aria-label="Increase quantity"><Plus size={14} /></button></div><span className="font-bold">{formatMoney(line.lineTotal, line.variant.currency)}</span></div></div></li>)}</ul>}</div>
    {lines.length > 0 && <div className="border-t border-[var(--border)] pt-5"><div className="flex justify-between text-lg font-black"><span>Subtotal</span><span>{formatMoney(subtotal, currency)}</span></div><p className="mt-2 text-xs leading-5 text-[var(--ink-muted)]">Shipping, tax, and any applicable fees are confirmed before you place your order.</p><Link href="/checkout" onClick={close} className="button-coral mt-5 w-full">Continue to checkout</Link><Link href="/cart" onClick={close} className="mt-3 block text-center text-sm font-bold underline underline-offset-4">View full cart</Link></div>}
  </aside></div>;
}
