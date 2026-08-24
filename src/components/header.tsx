"use client";

import { List, MagnifyingGlass, ShoppingBag, UserCircle, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";

import { useCartStore } from "@/stores/cart-store";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const itemCount = useCartStore((state) => state.itemCount);
  const openCart = useCartStore((state) => state.open);
  return (
    <>
      <a href="#main-content" className="fixed left-3 top-3 z-[100] -translate-y-24 rounded-md bg-[var(--coral)] px-4 py-3 font-bold focus:translate-y-0">Skip to content</a>
      <div className="bg-[var(--forest)] py-2 text-center text-[11px] font-bold uppercase tracking-[.14em] text-[var(--paper)]">Free shipping at $75 <span className="mx-2 text-[var(--mint)]">•</span> Built for adult educators</div>
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[rgba(247,243,232,.92)] backdrop-blur-xl">
        <div className="container-shell flex h-[72px] items-center justify-between gap-4">
          <button className="grid size-11 place-items-center lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><List size={24} /></button>
          <Link href="/" className="text-[1.28rem] font-black tracking-[-.055em]">ADRON <span className="font-medium">LAVENO</span></Link>
          <nav className="hidden items-center gap-7 text-sm font-bold lg:flex" aria-label="Main navigation">
            <Link href="/shop">Shop all</Link><Link href="/collections/classroom-organization">Organize</Link><Link href="/collections/teacher-planners">Plan</Link><Link href="/collections/classroom-labels">Label</Link><Link href="/about">Our approach</Link>
          </nav>
          <div className="flex items-center gap-1">
            <Link href="/search" className="grid size-11 place-items-center" aria-label="Search"><MagnifyingGlass size={21} /></Link>
            <Link href="/account/login" className="hidden size-11 place-items-center sm:grid" aria-label="Account"><UserCircle size={22} /></Link>
            <button className="relative grid size-11 place-items-center" onClick={openCart} aria-label={`Cart with ${itemCount} items`}><ShoppingBag size={22} /><span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-[var(--coral)] px-1 text-[11px] font-black">{itemCount}</span></button>
          </div>
        </div>
      </header>
      {menuOpen && <div className="fixed inset-0 z-50 bg-[var(--forest)] p-5 text-[var(--paper)]" data-lock-scroll="true">
        <div className="flex items-center justify-between"><span className="text-xl font-black">ADRON LAVENO</span><button className="grid size-12 place-items-center" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={26} /></button></div>
        <nav className="mt-16 grid gap-4 text-[clamp(2rem,10vw,4rem)] font-bold tracking-[-.05em]" onClick={() => setMenuOpen(false)}><Link href="/shop">Shop all</Link><Link href="/collections/classroom-organization">Organize</Link><Link href="/collections/teacher-planners">Plan</Link><Link href="/collections/classroom-labels">Label</Link><Link href="/about">Our approach</Link></nav>
      </div>}
    </>
  );
}
