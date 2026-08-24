"use client";

import { ArrowRight, CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { localAuthGateway } from "@/commerce/local/gateways";

type Mode = "login" | "register" | "recover";

export function AuthForm({ mode }: { mode: Mode }) {
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); const data = new FormData(event.currentTarget); const email = String(data.get("email") ?? ""); const password = String(data.get("password") ?? ""); const result = mode === "login" ? await localAuthGateway.login({ email, password }) : mode === "register" ? await localAuthGateway.register({ firstName: String(data.get("firstName") ?? ""), lastName: String(data.get("lastName") ?? ""), email, password }) : await localAuthGateway.recover(email); setStatus(result); setBusy(false); }
  const title = mode === "login" ? "Welcome back to the worktable." : mode === "register" ? "Make a teacher workspace." : "Reset the path in.";
  return <section className="container-shell grid min-h-[70vh] items-center gap-12 py-16 lg:grid-cols-[1fr_.8fr]"><div><p className="eyebrow text-[var(--coral)]">Your account</p><h1 className="headline mt-5 max-w-3xl">{title}</h1><p className="lede mt-6 max-w-xl">Save your classroom preferences, revisit past orders, and keep the details you need close at hand.</p></div><form onSubmit={submit} className="rounded-[14px] bg-[var(--white)] p-6 shadow-[var(--shadow)] sm:p-9">{mode === "register" && <div className="grid grid-cols-2 gap-3"><label className="label">First name<input className="field" name="firstName" required /></label><label className="label">Last name<input className="field" name="lastName" required /></label></div>}<label className={`label ${mode === "register" ? "mt-4" : ""}`}>Email<input className="field" type="email" name="email" autoComplete="email" required /></label>{mode !== "recover" && <label className="label mt-4">Password<input className="field" type="password" name="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required /><span className="text-xs font-normal text-[var(--ink-muted)]">Use at least 8 characters.</span></label>}{status && <div className={`mt-5 flex gap-2 rounded-lg p-3 text-sm font-bold ${status.ok ? "bg-[var(--mint)]" : "bg-red-100 text-red-900"}`} role="status">{status.ok && <CheckCircle size={18} />}{status.message}</div>}<button className="button-primary mt-6 w-full" disabled={busy}>{busy ? "Checking your account…" : mode === "recover" ? "Reset password" : mode === "register" ? "Create account" : "Sign in"} <ArrowRight size={17} /></button><div className="mt-5 flex flex-wrap justify-between gap-3 text-sm font-bold">{mode === "login" ? <><Link href="/account/forgot" className="underline underline-offset-4">Forgot password?</Link><Link href="/account/register">Create an account</Link></> : <Link href="/account/login">Back to sign in</Link>}</div></form></section>;
}
