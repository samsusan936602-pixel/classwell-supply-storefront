import { NextResponse } from "next/server";
import Stripe from "stripe";

import { parseRuntimeConfig } from "@/config/runtime";
import { STRIPE_API_VERSION } from "@/commerce/stripe/checkout";

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id");
  if (!sessionId) return NextResponse.json({ error: "Missing session_id." }, { status: 400 });

  const config = parseRuntimeConfig(process.env);
  if (!config.stripeSecretKey) return NextResponse.json({ error: "Stripe is not configured." }, { status: 503 });

  const stripe = new Stripe(config.stripeSecretKey, { apiVersion: STRIPE_API_VERSION });
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  return NextResponse.json({
    status: session.status,
    paymentStatus: session.payment_status,
    customerEmail: session.customer_details?.email ?? session.customer_email,
    orderNumber: session.payment_intent,
  });
}
