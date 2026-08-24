import { NextResponse } from "next/server";
import Stripe from "stripe";

import { STRIPE_API_VERSION } from "@/commerce/stripe/checkout";
import { parseRuntimeConfig } from "@/config/runtime";
import { sendOrderNotification } from "@/lib/order-notifications";

export async function POST(request: Request) {
  const config = parseRuntimeConfig(process.env);
  if (!config.stripeSecretKey || !config.stripeWebhookSecret) {
    return NextResponse.json({ error: "Stripe webhook is not configured." }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });

  const stripe = new Stripe(config.stripeSecretKey, { apiVersion: STRIPE_API_VERSION });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, config.stripeWebhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    await sendOrderNotification(event.data.object);
  }

  return NextResponse.json({ received: true });
}
