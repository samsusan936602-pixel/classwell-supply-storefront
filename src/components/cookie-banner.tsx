"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { localConsentGateway } from "@/commerce/local/gateways";

export function CookieBanner() {
  const consent = useSyncExternalStore(
    (onStoreChange) => { window.addEventListener("classwell-consent-change", onStoreChange); return () => window.removeEventListener("classwell-consent-change", onStoreChange); },
    () => window.localStorage.getItem("classwell-consent"),
    () => "server-hidden",
  );
  const visible = consent === null;
  const gpc = typeof navigator !== "undefined" && localConsentGateway.detectGpc();
  async function choose(analytics: boolean) { await localConsentGateway.save({ analytics, advertising: false }); window.dispatchEvent(new Event("classwell-consent-change")); }
  if (!visible) return null;
  return <section className="fixed bottom-3 left-3 right-3 z-[60] mx-auto max-w-3xl rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-5 shadow-[var(--shadow)]" aria-label="Cookie choices"><div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end"><div><h2 className="font-black tracking-tight">Privacy, without the fine-print fog.</h2><p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">Essential storage keeps the cart working. Optional analytics is off until you choose it, and targeted advertising remains off. {gpc && <strong>Global Privacy Control is detected and honored.</strong>} <Link href="/policies/cookies" className="underline underline-offset-4">Cookie notice</Link></p></div><div className="flex gap-2"><button className="button-secondary" onClick={() => choose(false)}>Essential only</button><button className="button-primary" onClick={() => choose(true)}>Allow analytics</button></div></div></section>;
}
