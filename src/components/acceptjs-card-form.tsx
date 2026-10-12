"use client";

import Script from "next/script";
import { FormEvent, useEffect, useState } from "react";

type OpaqueData = { dataDescriptor: string; dataValue: string };
type AcceptResponse = { messages: { resultCode: "Ok" | "Error"; message?: Array<{ text?: string }> }; opaqueData?: OpaqueData };

declare global {
  interface Window { Accept?: { dispatchData: (data: unknown, callback: (response: AcceptResponse) => void) => void }; }
}

export function AcceptJsCardForm({ onNonce, onError }: { onNonce: (opaqueData: OpaqueData) => Promise<void>; onError: (message: string) => void }) {
  const [config, setConfig] = useState<{ apiLoginId: string; clientKey: string } | null>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [cardCode, setCardCode] = useState("");

  useEffect(() => {
    void fetch("/api/payments/config").then(async (response) => {
      if (!response.ok) throw new Error();
      setConfig(await response.json());
    }).catch(() => {
      const message = "Secure payment could not be loaded. Refresh the page and try again.";
      setLoadError(message);
      onError(message);
    });
  }, [onError]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!config || !scriptReady || !window.Accept) return onError(loadError || "Secure payment is still loading. Please try again.");
    setBusy(true);
    let completed = false;
    const timeout = window.setTimeout(() => { completed = true; setBusy(false); onError("Card verification timed out before payment submission. Please return to checkout and try again."); }, 15_000);
    try {
      window.Accept.dispatchData({ authData: { apiLoginID: config.apiLoginId, clientKey: config.clientKey }, cardData: { cardNumber, month, year, cardCode } }, async (response) => {
        if (completed) return;
        completed = true;
        window.clearTimeout(timeout);
        if (response.messages.resultCode !== "Ok" || !response.opaqueData) {
          setBusy(false);
          onError("Card verification failed before payment submission. Check your card details and try again.");
          return;
        }
        setCardNumber(""); setMonth(""); setYear(""); setCardCode("");
        await onNonce(response.opaqueData).finally(() => setBusy(false));
      });
    } catch {
      window.clearTimeout(timeout);
      setBusy(false);
      onError("Secure payment could not be started. Refresh the page and try again.");
    }
  };

  const loading = !loadError && (!config || !scriptReady);
  return <><Script src="https://js.authorize.net/v1/Accept.js" strategy="afterInteractive" onLoad={() => setScriptReady(true)} onError={() => setLoadError("Secure payment could not be loaded. Refresh the page and try again.")} /><form onSubmit={submit} className="grid gap-4 rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-5"><h2 className="font-black">Card details</h2>{loading && <p role="status" className="text-sm text-[var(--ink-muted)]">Loading secure payment…</p>}{loadError && <p role="alert" className="rounded-md bg-red-100 p-3 text-sm font-bold text-red-900">{loadError}</p>}<input required autoComplete="cc-number" inputMode="numeric" placeholder="Card number" value={cardNumber} onChange={(event) => setCardNumber(event.target.value.replace(/\s/g, ""))} className="rounded-md border p-3" /><div className="grid gap-4 sm:grid-cols-3"><input required autoComplete="cc-exp-month" inputMode="numeric" maxLength={2} placeholder="MM" value={month} onChange={(event) => setMonth(event.target.value)} className="rounded-md border p-3" /><input required autoComplete="cc-exp-year" inputMode="numeric" maxLength={4} placeholder="YYYY" value={year} onChange={(event) => setYear(event.target.value)} className="rounded-md border p-3" /><input required autoComplete="cc-csc" inputMode="numeric" maxLength={4} placeholder="CVV" value={cardCode} onChange={(event) => setCardCode(event.target.value)} className="rounded-md border p-3" /></div><button type="submit" className="button-coral w-full" disabled={busy || loading || Boolean(loadError)}>{busy ? "Processing secure payment…" : "Pay securely"}</button></form></>;
}
