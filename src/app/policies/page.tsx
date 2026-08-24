import Link from "next/link";
import { policies } from "@/data/policies";

export const metadata = { title: "Policy center" };
export default function PoliciesPage() { return <section className="container-shell py-16 sm:py-24"><p className="eyebrow text-[var(--coral)]">Policy center</p><h1 className="headline mt-4">Clear terms. Visible choices.</h1><p className="lede mt-6 max-w-2xl">Find the policies and service information that guide the ADRON LAVENO shopping experience.</p><div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(policies).map(([handle, policy]) => <Link key={handle} href={`/policies/${handle}`} className="group min-h-44 rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-6 transition-transform hover:-translate-y-1"><span className="eyebrow text-[var(--coral)]">Policy</span><h2 className="mt-8 text-xl font-black tracking-tight">{policy.title}</h2></Link>)}</div></section>; }
