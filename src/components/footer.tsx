/* eslint-disable @next/next/no-img-element -- payment providers supply their original SVG marks. */
import Link from "next/link";

import { siteConfig } from "@/lib/site";

const links = {
  Shop: [["All supplies", "/shop"], ["Teacher planners", "/collections/teacher-planners"], ["Classroom labels", "/collections/classroom-labels"], ["Dry erase", "/collections/dry-erase-tools"], ["Organization", "/collections/classroom-organization"], ["Bulletin boards", "/collections/bulletin-board-kits"]],
  Help: [["FAQ", "/faq"], ["Contact", "/contact"], ["Shipping", "/policies/shipping"], ["Returns", "/policies/returns"], ["Product care", "/policies/product-care"], ["Accessibility", "/policies/accessibility"]],
  Legal: [["Privacy", "/policies/privacy"], ["Your privacy choices", "/privacy-choices"], ["Cookie notice", "/policies/cookies"], ["Terms", "/policies/terms"], ["IP & takedown", "/policies/ip-takedown"]],
} as const;

const paymentMethods = [
  { name: "Visa", logo: "https://cdn.simpleicons.org/visa/B8D8C8", width: 30 },
  { name: "Mastercard", logo: "https://cdn.simpleicons.org/mastercard/B8D8C8", width: 21 },
  { name: "American Express", logo: "https://cdn.simpleicons.org/americanexpress/B8D8C8", width: 20 },
  { name: "PayPal", logo: "https://cdn.simpleicons.org/paypal/B8D8C8", width: 22 },
  { name: "Apple Pay", logo: "https://cdn.simpleicons.org/applepay/B8D8C8", width: 25 },
] as const;

export function Footer() {
  const phoneHref = `tel:${siteConfig.supportPhone.replace(/[^\d+]/g, "")}`;
  return <footer className="mt-24 bg-[var(--forest)] py-16 text-[var(--paper)] sm:py-20 lg:py-24">
    <div className="container-shell grid gap-16 lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.65fr)] lg:gap-24">
      <section aria-label="ADRON LAVENO">
        <p className="text-xl font-semibold tracking-[-.05em]"><strong>ADRON</strong> LAVENO</p>
        <span className="mt-8 block h-1 w-14 bg-[var(--mint)]" aria-hidden="true" />
        <p className="mt-10 text-[clamp(2.6rem,5vw,5.2rem)] font-black leading-[.88] tracking-[-.07em]">More calm.<br />Less setup.</p>
        <p className="mt-8 max-w-sm text-base leading-7 text-[var(--mint)]">Classroom organization designed around the real workflows of adult educators.</p>
        <address className="mt-8 max-w-sm not-italic text-sm leading-6 text-white/70">
          <strong className="block text-[var(--paper)]">{siteConfig.legalName}</strong>
          <span className="block">{siteConfig.physicalAddress}</span>
          <span className="mt-2 block">Business representative:</span>
          <span className="block">{siteConfig.representativeName}</span>
          <a className="mt-1 inline-block underline underline-offset-4 hover:text-[var(--mint)]" href={phoneHref}>{siteConfig.supportPhone}</a>
        </address>
        <section aria-labelledby="accepted-payments" className="mt-11">
          <span className="block h-1 w-11 bg-[var(--mint)]" aria-hidden="true" />
          <h2 id="accepted-payments" className="eyebrow mt-7 text-[var(--gold)]">Accepted payments</h2>
          <ul className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3" aria-label="Accepted payment methods">
            {paymentMethods.map((method) => <li key={method.name}><img src={method.logo} alt={method.name} width={method.width} height={18} className="opacity-80" /></li>)}
          </ul>
        </section>
      </section>
      <div className="grid grid-cols-2 gap-x-8 gap-y-12 sm:grid-cols-3 lg:pt-28">{Object.entries(links).map(([heading, items]) => <div key={heading}><h2 className="eyebrow text-[var(--gold)]">{heading}</h2><span className="mt-7 block h-1 w-11 bg-[var(--mint)]" aria-hidden="true" /><ul className="mt-8 grid gap-4 text-sm leading-5">{items.map(([label, href]) => <li key={href}><Link href={href} className="transition-colors hover:text-[var(--mint)]">{label}</Link></li>)}</ul></div>)}</div>
    </div>
    <div className="container-shell mt-16 flex flex-col gap-4 border-t border-white/30 pt-7 text-xs text-white/65 sm:mt-20 sm:flex-row sm:items-center sm:justify-between">
      <p>&copy; 2026 {siteConfig.legalName}. All rights reserved.</p><p><a href={`mailto:${siteConfig.supportEmail}`} className="hover:text-[var(--mint)]">{siteConfig.supportEmail}</a></p>
    </div>
  </footer>;
}
