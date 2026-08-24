import Stripe from "stripe";

import {
  type CheckoutSessionInput,
  checkoutSessionInputSchema,
  dollarsToCents,
  shippingAmountForSubtotal,
} from "@/commerce/checkout-rules";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";
import { parseRuntimeConfig } from "@/config/runtime";

export const STRIPE_API_VERSION = "2026-07-29.dahlia";

async function buildStripeLineItems(lines: CheckoutSessionInput["lines"]) {
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  const summary: string[] = [];
  let subtotalCents = 0;

  for (const line of lines) {
    const product = await localCatalogRepository.getProduct(line.productHandle);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    if (!product || !variant || variant.inventoryStatus === "out-of-stock") {
      throw new Error("One or more cart items are no longer available.");
    }

    const unitAmount = dollarsToCents(variant.price);
    subtotalCents += unitAmount * line.quantity;
    summary.push(`${line.quantity} x ${product.title} (${variant.sku})`);
    lineItems.push({
      quantity: line.quantity,
      price_data: {
        currency: "usd",
        unit_amount: unitAmount,
        product_data: {
          name: product.title,
          description: variant.title,
          images: product.media[0]?.url ? [product.media[0].url] : undefined,
          metadata: {
            product_handle: product.handle,
            variant_id: variant.id,
            sku: variant.sku,
          },
        },
      },
    });
  }

  return { lineItems, subtotalCents, summary };
}

export async function createEmbeddedCheckoutSession(input: CheckoutSessionInput, origin: string) {
  const config = parseRuntimeConfig(process.env);
  if (!config.stripeSecretKey) throw new Error("Stripe is not configured.");

  const stripe = new Stripe(config.stripeSecretKey, { apiVersion: STRIPE_API_VERSION });
  const { lineItems, subtotalCents, summary } = await buildStripeLineItems(input.lines);
  const shippingCents = shippingAmountForSubtotal(subtotalCents);
  const returnUrl = new URL("/order/complete", origin || config.siteUrl);
  returnUrl.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");

  return stripe.checkout.sessions.create({
    mode: "payment",
    ui_mode: "embedded_page",
    currency: "usd",
    line_items: lineItems,
    return_url: returnUrl.toString(),
    automatic_tax: { enabled: true },
    billing_address_collection: "auto",
    shipping_address_collection: { allowed_countries: ["US"] },
    shipping_options: [{
      shipping_rate_data: {
        type: "fixed_amount",
        display_name: shippingCents === 0 ? "Free standard shipping" : "Standard classroom delivery",
        fixed_amount: { amount: shippingCents, currency: "usd" },
        delivery_estimate: {
          minimum: { unit: "business_day", value: 4 },
          maximum: { unit: "business_day", value: 7 },
        },
      },
    }],
    metadata: {
      order_notification_email: config.orderNotificationEmail,
      cart_summary: summary.join(" | ").slice(0, 500),
    },
    payment_intent_data: {
      metadata: {
        cart_summary: summary.join(" | ").slice(0, 500),
      },
    },
  });
}

export { checkoutSessionInputSchema };
