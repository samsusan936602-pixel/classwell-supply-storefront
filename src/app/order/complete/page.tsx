"use client";

import { CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";

export default function OrderCompletePage() {
  const savedOrder = useSyncExternalStore(() => () => undefined, () => window.sessionStorage.getItem("classwell-order"), () => null);
  const order = useMemo<{ orderNumber: string } | null>(() => savedOrder ? JSON.parse(savedOrder) : null, [savedOrder]);
  const orderNumber = order?.orderNumber ?? null;

  return <section className="container-shell py-24 text-center"><CheckCircle size={58} weight="fill" className="mx-auto text-[var(--mint)]" /><p className="eyebrow mt-6 text-[var(--coral)]">Payment return received</p><h1 className="headline mt-4">Thank you for choosing ADRON LAVENO.</h1><p className="lede mx-auto mt-6 max-w-2xl">{orderNumber ? `Your order reference is ${orderNumber}. ` : ""}Payment confirmation is being verified. Please do not place a duplicate order; we will contact you after confirmation.</p><Link href="/shop" className="button-primary mt-8">Return to the catalog</Link></section>;
}
