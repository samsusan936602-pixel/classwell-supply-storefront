import { ArrowDown, ArrowRight, CheckCircle, Clock, Recycle, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";

import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";
import { categoryHref } from "@/lib/format";

export default async function HomePage() {
  const [categories, featured] = await Promise.all([
    localCatalogRepository.getCategories(),
    localCatalogRepository.search({ sort: "featured" }),
  ]);
  return <>
    <section className="noise relative min-h-[calc(100svh-104px)] overflow-hidden border-b border-[var(--border)]">
      <div className="container-shell grid min-h-[calc(100svh-104px)] items-center gap-12 py-12 lg:grid-cols-[1.03fr_.97fr] lg:py-8">
        <div className="relative z-10 max-w-3xl">
          <Reveal><p className="eyebrow mb-5 flex items-center gap-3"><span className="h-px w-8 bg-[var(--coral)]" /> Classroom organization for teachers</p></Reveal>
          <Reveal delay={.06}><h1 className="display">Clear the desk.<br /><span className="text-[var(--coral)]">Keep the day.</span></h1></Reveal>
          <Reveal delay={.12}><p className="lede mt-7 max-w-xl">Thoughtful systems for planning, sorting, labeling, and resetting your classroom, designed around the work only teachers see.</p></Reveal>
          <Reveal delay={.18} className="mt-8 flex flex-wrap gap-3"><Link href="/shop" className="button-primary">Shop the 100-piece catalog <ArrowRight size={17} weight="bold" /></Link><Link href="/collections/classroom-organization" className="button-secondary">Start with organization</Link></Reveal>
          <div className="mt-12 flex items-center gap-3 text-xs font-bold text-[var(--ink-muted)]"><span className="grid size-8 place-items-center rounded-full bg-[var(--mint)]"><ArrowDown size={15} /></span> Shop by the task in front of you</div>
        </div>
        <Reveal className="relative min-h-[460px] lg:min-h-[620px]" delay={.12}>
          <div className="absolute inset-x-[10%] top-[4%] aspect-[4/5] rotate-[2.5deg] overflow-hidden rounded-[14px] bg-[var(--mint)] shadow-[var(--shadow)]"><Image src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=88" alt="Calm, organized work surface with notebooks and supplies" fill priority unoptimized sizes="(max-width: 1024px) 90vw, 44vw" className="object-cover" /></div>
          <div className="absolute bottom-[5%] left-0 w-[47%] -rotate-[4deg] rounded-[12px] bg-[var(--gold)] p-5 shadow-xl"><p className="eyebrow">Monday reset</p><ol className="mt-5 grid gap-3 text-sm font-bold"><li className="border-b border-[var(--forest)]/20 pb-2">01 · File returned work</li><li className="border-b border-[var(--forest)]/20 pb-2">02 · Stage small groups</li><li>03 · Set tomorrow’s focus</li></ol></div>
          <div className="absolute right-0 top-[14%] grid w-[35%] gap-2 rounded-[12px] bg-[var(--paper)] p-4 shadow-xl"><span className="eyebrow">Labels ready</span><span className="rounded-md bg-[var(--mint)] px-3 py-2 text-xs font-bold">RETURN</span><span className="rounded-md bg-[var(--coral)] px-3 py-2 text-xs font-bold">REVIEW</span><span className="rounded-md bg-[var(--blue)] px-3 py-2 text-xs font-bold">FILE</span></div>
        </Reveal>
      </div>
    </section>

    <section className="py-24 sm:py-32">
      <div className="container-shell">
        <Reveal className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end"><div><p className="eyebrow text-[var(--coral)]">Shop by workflow</p><h2 className="headline mt-4 max-w-3xl">Five systems. One calmer room.</h2></div><p className="max-w-sm text-sm leading-6 text-[var(--ink-muted)]">Move from scattered supplies to repeatable routines, one working zone at a time.</p></Reveal>
        <div className="mt-14 grid border-y border-[var(--border)] lg:grid-cols-5">
          {categories.map((category, index) => <Reveal key={category.handle} delay={index * .04} className="group relative min-h-[300px] border-b border-[var(--border)] p-5 transition-colors hover:bg-[var(--white)] lg:border-b-0 lg:border-r lg:last:border-r-0">
            <Link href={categoryHref(category.handle)} className="absolute inset-0 p-5"><span className="text-xs font-black text-[var(--coral)]">0{index + 1}</span><div className="mt-16"><p className="text-[2.1rem] font-black leading-none tracking-[-.055em]">{category.shortName}</p><p className="mt-5 text-sm leading-6 text-[var(--ink-muted)]">{category.description}</p></div><span className="absolute bottom-5 right-5 grid size-10 place-items-center rounded-full border border-[var(--border)] transition-all group-hover:bg-[var(--forest)] group-hover:text-[var(--paper)]"><ArrowRight size={16} /></span></Link>
          </Reveal>)}
        </div>
      </div>
    </section>

    <section className="bg-[var(--mint)] py-20 sm:py-28">
      <div className="container-shell grid items-center gap-12 lg:grid-cols-[.92fr_1.08fr]">
        <Reveal className="relative min-h-[520px]"><div className="absolute inset-y-0 left-0 right-[12%] overflow-hidden rounded-[14px]"><Image src="https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1400&q=88" alt="Adult educator workspace organized for planning" fill unoptimized sizes="(max-width: 1024px) 90vw, 44vw" className="object-cover" /></div><div className="absolute bottom-7 right-0 max-w-[230px] rounded-[12px] bg-[var(--forest)] p-5 text-[var(--paper)] shadow-xl"><Clock size={24} className="text-[var(--gold)]" /><p className="mt-7 text-xl font-black tracking-tight">Build tomorrow before leaving today.</p></div></Reveal>
        <Reveal><p className="eyebrow">The ADRON LAVENO method</p><h2 className="headline mt-5">Organize for the handoff.</h2><p className="lede mt-6 max-w-xl text-[var(--forest)]">A classroom system succeeds when tomorrow-you, a substitute, or a teaching partner can understand it in seconds.</p><div className="mt-10 grid gap-6 sm:grid-cols-2"><div className="border-t border-[var(--forest)]/25 pt-4"><p className="eyebrow">01 · Capture</p><p className="mt-3 text-sm leading-6">Give incoming paper and tasks one reliable landing place.</p></div><div className="border-t border-[var(--forest)]/25 pt-4"><p className="eyebrow">02 · Sort</p><p className="mt-3 text-sm leading-6">Separate action, reference, and return paths at a glance.</p></div><div className="border-t border-[var(--forest)]/25 pt-4"><p className="eyebrow">03 · Signal</p><p className="mt-3 text-sm leading-6">Use calm labels so systems explain themselves.</p></div><div className="border-t border-[var(--forest)]/25 pt-4"><p className="eyebrow">04 · Reset</p><p className="mt-3 text-sm leading-6">End the day with a short, repeatable closing routine.</p></div></div><Link href="/about" className="button-primary mt-9">See our design approach <ArrowRight size={17} /></Link></Reveal>
      </div>
    </section>

    <section className="py-24 sm:py-32">
      <div className="container-shell">
        <Reveal className="flex items-end justify-between gap-5"><div><p className="eyebrow text-[var(--coral)]">Teacher desk edit</p><h2 className="headline mt-4">Start with the visible work.</h2></div><Link href="/shop" className="hidden items-center gap-2 font-bold underline underline-offset-4 sm:flex">View all 100 <ArrowRight size={16} /></Link></Reveal>
        <div className="mt-14 grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{featured.items.slice(0, 8).map((product, index) => <Reveal key={product.id} delay={(index % 4) * .045}><ProductCard product={product} /></Reveal>)}</div>
      </div>
    </section>

    <section className="container-shell">
      <div className="paper-grid overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--white)] p-7 sm:p-12 lg:p-16">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_.8fr] lg:items-end"><Reveal><p className="eyebrow text-[var(--coral)]">Back-to-school, paced differently</p><h2 className="headline mt-5 max-w-4xl">Set the room in layers, not one exhausting haul.</h2><p className="lede mt-6 max-w-2xl">Start with teacher-controlled zones, then add labels and display tools once the room’s routines are clear.</p></Reveal><Reveal className="lg:justify-self-end"><Link href="/shop?tag=back-to-school" className="button-coral">Build your setup <ArrowRight size={17} weight="bold" /></Link></Reveal></div>
        <div className="mt-16 grid gap-5 md:grid-cols-3"><div className="border-t-2 border-[var(--coral)] pt-4"><span className="eyebrow">First</span><h3 className="mt-3 text-xl font-black">Teacher command zone</h3><p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">Plan, incoming paper, and tomorrow’s materials.</p></div><div className="border-t-2 border-[var(--gold)] pt-4"><span className="eyebrow">Then</span><h3 className="mt-3 text-xl font-black">Shared routines</h3><p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">Turn-in, absent work, small groups, and supplies.</p></div><div className="border-t-2 border-[var(--mint)] pt-4"><span className="eyebrow">Finally</span><h3 className="mt-3 text-xl font-black">Visible signals</h3><p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">Labels, agenda, calendar, and learning goals.</p></div></div>
      </div>
    </section>

    <section className="py-24"><div className="container-shell grid gap-8 border-y border-[var(--border)] py-10 sm:grid-cols-2 lg:grid-cols-4">{[
      [ShieldCheck, "Transparent totals", "No surprise mandatory fees hidden at the last step."],
      [Recycle, "Reusable by design", "Dry erase and modular options reduce repetitive setup."],
      [CheckCircle, "Adult educator focus", "No children’s toys in the launch catalog."],
      [Clock, "7-day returns", "A clear returns policy for more confident classroom planning."],
    ].map(([Icon, title, text]) => <div key={String(title)} className="grid grid-cols-[32px_1fr] gap-3"><Icon size={25} /><div><h2 className="font-black">{String(title)}</h2><p className="mt-1 text-sm leading-6 text-[var(--ink-muted)]">{String(text)}</p></div></div>)}</div></section>
  </>;
}
