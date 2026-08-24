"use client";

import { CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { useCartStore } from "@/stores/cart-store";

export default function OrderCompletePage() {
  const savedOrder = useSyncExternalStore(() => () => undefined, () => window.sessionStorage.getItem("classwell-order"), () => null);
  const order = useMemo<{ orderNumber: string } | null>(() => savedOrder ? JSON.parse(savedOrder) : null, [savedOrder]);
  const clear = useCartStore((state) => state.clear);
  const [stripeOrder, setStripeOrder] = useState<string | null>(null);

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    if (!sessionId) return;

    clear();
    void fetch(`/api/checkout/session-status?session_id=${encodeURIComponent(sessionId)}`)
      .then((response) => response.ok ? response.json() : null)
      .then((payload: { orderNumber?: string } | null) => setStripeOrder(payload?.orderNumber ?? sessionId))
      .catch(() => setStripeOrder(sessionId));
  }, [clear]);

  const orderNumber = stripeOrder ?? order?.orderNumber ?? null;

  return <section className="container-shell py-24 text-center"><CheckCircle size={58} weight="fill" className="mx-auto text-[var(--mint)]" /><p className="eyebrow mt-6 text-[var(--coral)]">Order received</p><h1 className="headline mt-4">Thanks for choosing ADRON LAVENO.</h1><p className="lede mx-auto mt-6 max-w-2xl">{orderNumber ? `Your order reference is ${orderNumber}.` : "Your order details are ready."} We will keep you updated as your classroom supplies move forward.</p><Link href="/shop" className="button-primary mt-8">Return to the catalog</Link></section>;
}
