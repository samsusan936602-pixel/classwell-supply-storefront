import { Package, UserCircle } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

export const metadata = { title: "Your account" };

export default function AccountPage() { return <section className="container-shell py-20"><p className="eyebrow text-[var(--coral)]">Your account</p><h1 className="headline mt-4">Teacher workspace.</h1><div className="mt-12 grid gap-6 md:grid-cols-2"><div className="rounded-[14px] bg-[var(--white)] p-7"><UserCircle size={30} /><h2 className="mt-8 text-2xl font-black">Profile</h2><p className="mt-3 text-sm leading-6 text-[var(--ink-muted)]">Keep your classroom preferences and order details in one easy-to-find place.</p><Link href="/account/login" className="button-secondary mt-6">Sign in</Link></div><div className="rounded-[14px] bg-[var(--mint)] p-7"><Package size={30} /><h2 className="mt-8 text-2xl font-black">Orders</h2><p className="mt-3 text-sm leading-6">Track your supplies and revisit the details that keep each classroom running smoothly.</p><Link href="/shop" className="button-primary mt-6">Browse products</Link></div></div></section>; }
