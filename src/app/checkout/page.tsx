"use client";

import { ArrowLeft, LockKey } from "@phosphor-icons/react";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";

import { cartLinesToCheckoutInput, shippingAmountForSubtotal } from "@/commerce/checkout-rules";
import { formatMoney } from "@/lib/format";
import { useCartStore } from "@/stores/cart-store";

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

export default function CheckoutPage() {
  const { lines, subtotal, currency, hydrated } = useCartStore();
  const [error, setError] = useState("");
  const subtotalCents = Math.round(subtotal * 100);
  const shipping = shippingAmountForSubtotal(subtotalCents) / 100;
  const totalBeforeTax = useMemo(() => subtotal + shipping, [shipping, subtotal]);

  const fetchClientSecret = useCallback(async () => {
    setError("");
    const input = cartLinesToCheckoutInput(lines);
    const response = await fetch("/api/checkout/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    const payload = await response.json() as { clientSecret?: string; error?: string };
    if (!response.ok || !payload.clientSecret) {
      const message = payload.error ?? "Checkout could not be started.";
      setError(message);
      throw new Error(message);
    }
    return payload.clientSecret;
  }, [lines]);

  if (!hydrated) return <div className="container-shell py-24">Preparing checkout...</div>;

  if (!lines.length) {
    return (
      <section className="container-shell py-24 text-center">
        <h1 className="headline">Your cart is empty</h1>
        <p className="lede mt-5">Add a classroom essential to your worktable to begin checkout.</p>
        <Link href="/shop" className="button-primary mt-7">Browse supplies</Link>
      </section>
    );
  }

  return (
    <section className="container-shell py-12 sm:py-20">
      <div className="flex flex-col justify-between gap-5 border-b border-[var(--border)] pb-7 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-[var(--coral)]">Checkout</p>
          <h1 className="mt-3 text-4xl font-black tracking-[-.05em]">Secure checkout</h1>
        </div>
        <Link href="/cart" className="button-secondary">
          <ArrowLeft size={17} /> Edit cart
        </Link>
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_370px]">
        <div>
          <div className="mb-5 flex items-start gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-5">
            <LockKey size={25} />
            <div>
              <h2 className="font-black">Stripe secure payment</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">
                Email, U.S. shipping address, automatic tax, and card details are collected inside Stripe.
              </p>
            </div>
          </div>

          {error && <p className="mb-5 rounded-lg bg-red-100 p-3 text-sm font-bold text-red-900" role="alert">{error}</p>}

          {!stripePromise ? (
            <p className="rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-6 font-bold" role="alert">
              Stripe checkout is not configured yet.
            </p>
          ) : (
            <div className="min-h-[620px] rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-3 sm:p-5">
              <EmbeddedCheckoutProvider stripe={stripePromise} options={{ fetchClientSecret }}>
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            </div>
          )}
        </div>

        <aside className="h-fit rounded-[14px] bg-[var(--white)] p-6 lg:sticky lg:top-28">
          <h2 className="font-black">Order summary</h2>
          <ul className="mt-5 grid gap-3 text-sm">
            {lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-4">
                <span>
                  {line.quantity} x {line.title}
                  <small className="block text-[var(--ink-muted)]">{line.variant.title}</small>
                </span>
                <strong>{formatMoney(line.lineTotal, line.variant.currency)}</strong>
              </li>
            ))}
          </ul>
          <div className="mt-5 grid gap-3 border-t border-[var(--border)] pt-5 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><strong>{formatMoney(subtotal, currency)}</strong></div>
            <div className="flex justify-between"><span>Shipping</span><strong>{shipping ? formatMoney(shipping, currency) : "Free"}</strong></div>
            <div className="flex justify-between text-[var(--ink-muted)]"><span>Tax</span><strong>Calculated by Stripe</strong></div>
            <div className="flex justify-between border-t border-[var(--border)] pt-4 text-lg"><span>Total before tax</span><strong>{formatMoney(totalBeforeTax, currency)}</strong></div>
          </div>
        </aside>
      </div>
    </section>
  );
}
