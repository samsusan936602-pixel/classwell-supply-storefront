"use client";

import { type FormEvent, useState } from "react";

export function ContactForm() {
  const [sent, setSent] = useState(false);
  function submit(e: FormEvent) {
    e.preventDefault();
    setSent(true);
  }

  return <form onSubmit={submit} className="rounded-[14px] bg-[var(--white)] p-7"><label className="label">Name<input className="field" required /></label><label className="label mt-4">Email<input className="field" type="email" required /></label><label className="label mt-4">Topic<select className="field"><option>Product question</option><option>Shipping or return</option><option>Accessibility</option><option>Privacy request</option><option>IP or takedown</option></select></label><label className="label mt-4">Message<textarea className="field min-h-32 resize-y" required /></label>{sent && <p role="status" className="mt-4 rounded-lg bg-[var(--mint)] p-3 text-sm font-bold">Thanks for getting in touch. We will review your note shortly.</p>}<button className="button-primary mt-6 w-full">Send message</button></form>;
}
