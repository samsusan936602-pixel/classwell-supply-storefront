"use client";

import { ArrowLeft, LockKey } from "@phosphor-icons/react";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import { AcceptJsCardForm } from "@/components/acceptjs-card-form";
import { PaymentResultModal } from "@/components/payment-result-modal";
import { type CustomerPaymentStatus } from "@/commerce/authorizenet/payment-status";
import { billingCountries } from "@/commerce/checkout-countries";
import { shippingAmountForSubtotal } from "@/commerce/checkout-rules";
import { formatMoney } from "@/lib/format";
import { useCartStore } from "@/stores/cart-store";

type Address = { firstName: string; lastName: string; address: string; city: string; state: string; zip: string; country: string };
type PaymentResult = { status: CustomerPaymentStatus; message: string };
type OpaqueData = { dataDescriptor: string; dataValue: string };
const emptyAddress: Address = { firstName: "", lastName: "", address: "", city: "", state: "", zip: "", country: "USA" };

export default function CheckoutPage() {
  const { lines, subtotal, currency, hydrated } = useCartStore();
  const [email, setEmail] = useState("");
  const [billing, setBilling] = useState<Address>(emptyAddress);
  const [shipping, setShipping] = useState<Address>(emptyAddress);
  const [sameShipping, setSameShipping] = useState(true);
  const [step, setStep] = useState<"details" | "card">("details");
  const [paymentError, setPaymentError] = useState("");
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const subtotalCents = Math.round(subtotal * 100);
  const shippingAmount = shippingAmountForSubtotal(subtotalCents) / 100;
  const total = useMemo(() => subtotal + shippingAmount, [shippingAmount, subtotal]);

  useEffect(() => { if (billing.country !== "USA") setSameShipping(false); }, [billing.country]);

  const updateAddress = (kind: "billing" | "shipping", key: keyof Address, value: string) => {
    (kind === "billing" ? setBilling : setShipping)((current) => ({ ...current, [key]: value }));
  };
  const cardError = useCallback((message: string) => setPaymentResult({ status: "declined", message }), []);
  const shippingForCheckout = sameShipping && billing.country === "USA" ? billing : shipping;

  const beginCardStep = (event: FormEvent) => {
    event.preventDefault();
    setPaymentError("");
    setStep("card");
  };
  const submitNonce = async (opaqueData: OpaqueData) => {
    setPaymentError("");
    try {
    const response = await fetch("/api/payments/charge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines: lines.map((line) => ({ productHandle: line.productHandle, variantId: line.variant.id, quantity: line.quantity })), customer: { email, billing, shipping: shippingForCheckout }, opaqueData }) });
    const payload = await response.json() as { status?: CustomerPaymentStatus; message?: string; error?: string };
    if (!response.ok || !payload.status || !payload.message) {
      setPaymentResult(response.status === 400 || response.status === 403
        ? { status: "declined", message: payload.error ?? "Check your checkout details before trying again." }
        : { status: "verifying", message: "Your payment result has not been confirmed. Please do not pay again; contact support to check the transaction." });
      return;
    }
    setPaymentResult({ status: payload.status, message: payload.message });
    } catch {
      setPaymentResult({ status: "verifying", message: "Your payment result has not been confirmed. Please do not pay again; contact support to check the transaction." });
    }
  };
  const addressFields = (kind: "billing" | "shipping", value: Address, label: string) => {
    const isBilling = kind === "billing";
    const isUsAddress = value.country === "USA";
    return <fieldset className="grid gap-4 rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-5"><legend className="px-2 font-black">{label}</legend><div className="grid gap-4 sm:grid-cols-2"><input required placeholder="First name" value={value.firstName} onChange={(event) => updateAddress(kind, "firstName", event.target.value)} className="rounded-md border p-3" /><input required placeholder="Last name" value={value.lastName} onChange={(event) => updateAddress(kind, "lastName", event.target.value)} className="rounded-md border p-3" /></div><input required placeholder="Street address" value={value.address} onChange={(event) => updateAddress(kind, "address", event.target.value)} className="rounded-md border p-3" /><div className="grid gap-4 sm:grid-cols-3"><input required placeholder="City" value={value.city} onChange={(event) => updateAddress(kind, "city", event.target.value)} className="rounded-md border p-3" /><input required maxLength={isUsAddress ? 2 : 60} placeholder={isUsAddress ? "State" : "State / province / region"} value={value.state} onChange={(event) => updateAddress(kind, "state", event.target.value)} className="rounded-md border p-3" /><input required inputMode={isUsAddress ? "numeric" : "text"} placeholder={isUsAddress ? "ZIP code" : "Postal code"} value={value.zip} onChange={(event) => updateAddress(kind, "zip", event.target.value)} className="rounded-md border p-3" /></div><label className="grid gap-2 text-sm font-bold">Country<select value={value.country} onChange={(event) => updateAddress(kind, "country", event.target.value)} disabled={!isBilling} className="rounded-md border bg-white p-3 disabled:cursor-not-allowed disabled:opacity-70">{isBilling ? billingCountries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>) : <option value="USA">United States</option>}</select>{!isBilling && <span className="text-xs font-normal text-[var(--ink-muted)]">We currently ship only within the United States.</span>}</label></fieldset>;
  };

  if (!hydrated) return <div className="container-shell py-24">Preparing checkout...</div>;
  if (!lines.length) return <section className="container-shell py-24 text-center"><h1 className="headline">Your cart is empty</h1><p className="lede mt-5">Add a classroom essential to your worktable to begin checkout.</p><Link href="/shop" className="button-primary mt-7">Browse supplies</Link></section>;

  return <section className="container-shell py-12 sm:py-20"><div className="flex flex-col justify-between gap-5 border-b border-[var(--border)] pb-7 sm:flex-row sm:items-end"><div><p className="eyebrow text-[var(--coral)]">Checkout</p><h1 className="mt-3 text-4xl font-black tracking-[-.05em]">Secure checkout</h1></div><Link href="/cart" className="button-secondary"><ArrowLeft size={17} /> Edit cart</Link></div><div className="mt-10 grid gap-12 lg:grid-cols-[1fr_370px]"><div><div className="mb-5 flex items-start gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-5"><LockKey size={25} /><div><h2 className="font-black">Secure payment</h2><p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">Your payment details are encrypted and processed securely.</p></div></div>{step === "details" ? <form onSubmit={beginCardStep} className="grid gap-5"><label className="grid gap-2 text-sm font-bold">Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="rounded-md border p-3" /></label>{addressFields("billing", billing, "Billing address")}{billing.country === "USA" && <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={sameShipping} onChange={(event) => setSameShipping(event.target.checked)} /> Shipping address is the same as billing</label>}{!sameShipping && addressFields("shipping", shipping, "Shipping address")}<button className="button-coral w-full" type="submit">Continue to card details</button></form> : <AcceptJsCardForm onNonce={submitNonce} onError={cardError} />}{paymentError && <p role="alert" className="mt-4 rounded-md bg-red-100 p-3 text-sm font-bold text-red-900">{paymentError}</p>}</div><aside className="h-fit rounded-[14px] bg-[var(--white)] p-6 lg:sticky lg:top-28"><h2 className="font-black">Order summary</h2><ul className="mt-5 grid gap-3 text-sm">{lines.map((line) => <li key={line.id} className="flex justify-between gap-4"><span>{line.quantity} x {line.title}<small className="block text-[var(--ink-muted)]">{line.variant.title}</small></span><strong>{formatMoney(line.lineTotal, line.variant.currency)}</strong></li>)}</ul><div className="mt-5 grid gap-3 border-t border-[var(--border)] pt-5 text-sm"><div className="flex justify-between"><span>Subtotal</span><strong>{formatMoney(subtotal, currency)}</strong></div><div className="flex justify-between"><span>Shipping</span><strong>{shippingAmount ? formatMoney(shippingAmount, currency) : "Free"}</strong></div><div className="flex justify-between text-[var(--ink-muted)]"><span>Tax</span><strong>$0.00</strong></div><div className="flex justify-between border-t border-[var(--border)] pt-4 text-lg"><span>Total</span><strong>{formatMoney(total, currency)}</strong></div></div></aside></div>{paymentResult && <PaymentResultModal result={paymentResult} onRetry={() => { setPaymentResult(null); setStep("details"); }} />}</section>;
}
