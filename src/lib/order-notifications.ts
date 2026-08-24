import Stripe from "stripe";

import { parseRuntimeConfig } from "@/config/runtime";
import { siteConfig } from "@/lib/site";

function money(amountTotal: number | null, currency: string | null) {
  if (amountTotal === null || !currency) return "Total unavailable";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amountTotal / 100);
}

export async function sendOrderNotification(session: Stripe.Checkout.Session) {
  const config = parseRuntimeConfig(process.env);
  if (!config.brevoApiKey) return { sent: false, reason: "Brevo is not configured." };

  const orderId = typeof session.payment_intent === "string" ? session.payment_intent : session.id;
  const customerEmail = session.customer_details?.email ?? session.customer_email ?? "No customer email captured";
  const shipping = session.customer_details?.address;
  const address = shipping
    ? [shipping.line1, shipping.line2, `${shipping.city ?? ""}, ${shipping.state ?? ""} ${shipping.postal_code ?? ""}`.trim(), shipping.country].filter(Boolean).join("\n")
    : "No shipping address captured";

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": config.brevoApiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: siteConfig.supportEmail, name: siteConfig.name },
      to: [{ email: config.orderNotificationEmail }],
      subject: `New ADRON LAVENO order ${orderId}`,
      textContent: [
        `Order: ${orderId}`,
        `Stripe session: ${session.id}`,
        `Customer: ${customerEmail}`,
        `Payment status: ${session.payment_status}`,
        `Total: ${money(session.amount_total, session.currency)}`,
        "",
        "Shipping address:",
        address,
        "",
        "Cart summary:",
        session.metadata?.cart_summary ?? "See Stripe Dashboard for line items.",
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Brevo notification failed: ${response.status} ${detail}`.trim());
  }

  return { sent: true };
}
