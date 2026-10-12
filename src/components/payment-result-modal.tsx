import Link from "next/link";

import type { CustomerPaymentStatus } from "@/commerce/authorizenet/payment-status";

type PaymentResult = { status: CustomerPaymentStatus; message: string };

const titles: Record<CustomerPaymentStatus, string> = {
  approved: "Payment approved",
  declined: "Payment not approved",
  review: "Payment under review",
  voided: "Payment canceled",
  refunded: "Payment refunded",
  verifying: "Verifying payment",
};

export function PaymentResultModal({ result, onRetry }: { result: PaymentResult; onRetry: () => void }) {
  const retryable = result.status === "declined" || result.status === "voided";
  return <div className="fixed inset-0 z-[80] grid place-items-center bg-black/35 p-5" role="presentation"><section role="dialog" aria-modal="true" aria-label="Payment result" className="w-full max-w-md rounded-[18px] bg-[var(--white)] p-7 text-center shadow-2xl"><p className="eyebrow text-[var(--coral)]">Secure checkout</p><h2 className="mt-3 text-2xl font-black tracking-tight">{titles[result.status]}</h2><p className="mt-4 leading-6 text-[var(--ink-muted)]">{result.message}</p><div className="mt-7 grid gap-3">{retryable ? <button type="button" className="button-coral w-full" onClick={onRetry}>Try payment again</button> : <Link href="/shop" className="button-primary w-full">Continue shopping</Link>}{result.status === "review" && <Link href="/shop" className="button-primary w-full">Return to store</Link>}</div></section></div>;
}
