import { notFound } from "next/navigation";
import { policies, type PolicyHandle } from "@/data/policies";
import { siteConfig } from "@/lib/site";

export default async function PolicyPage({ params }: { params: Promise<{ handle: string }> }) { const { handle } = await params; const policy = policies[handle as PolicyHandle]; if (!policy) notFound(); return <section className="container-shell py-16 sm:py-24"><div className="prose-legal"><p className="eyebrow text-[var(--coral)]">Effective July 14, 2026</p><h1 className="headline mt-4">{policy.title}</h1><p className="lede mt-7">{policy.intro}</p>{policy.sections.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}<section><h2>Business contact</h2><p>{siteConfig.name} is operated by {siteConfig.legalName}. For support or policy requests, email <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a>. Business address: {siteConfig.physicalAddress}.</p></section></div></section>; }
