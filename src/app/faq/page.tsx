export const metadata = { title: "Frequently asked questions" };

const faqs = [
  ["Who are these products for?", "ADRON LAVENO is built around the routines of adult educators—planning lessons, organizing materials, preparing displays, and keeping shared spaces ready for learning."],
  ["How do I choose the right product?", "Each product page includes specifications, images, SKU details, and classroom-use guidance to help you compare options with confidence."],
  ["How does shipping work?", "Available delivery options, estimated timing, and any shipping charges are shown as you move through the order experience. See our Shipping Policy for more detail."],
  ["What is the return policy?", "Eligible items may be returned within 7 days of delivery. Visit Returns & Refunds for return steps, timing, and item-specific details."],
  ["How are privacy choices handled?", "Essential storage keeps the shopping experience working. Optional analytics remains your choice, and supported Global Privacy Control signals are honored."],
  ["How can I get help?", "Visit our Contact page for help with products, shipping, returns, accessibility, privacy, or intellectual-property questions."],
];

export default function FAQPage() { return <section className="container-shell py-16 sm:py-24"><p className="eyebrow text-[var(--coral)]">The practical details</p><h1 className="headline mt-4">Questions, clearly filed.</h1><div className="mt-14 max-w-4xl border-t border-[var(--border)]">{faqs.map(([question, answer]) => <details key={question} className="group border-b border-[var(--border)] py-5"><summary className="cursor-pointer list-none pr-12 text-lg font-black tracking-tight">{question}<span className="float-right text-[var(--coral)] group-open:rotate-45">+</span></summary><p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--ink-muted)]">{answer}</p></details>)}</div></section>; }
