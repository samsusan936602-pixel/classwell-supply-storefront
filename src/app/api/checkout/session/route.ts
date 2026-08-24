import { NextResponse } from "next/server";

import { checkoutSessionInputSchema } from "@/commerce/checkout-rules";
import { createEmbeddedCheckoutSession } from "@/commerce/stripe/checkout";

export async function POST(request: Request) {
  const input = checkoutSessionInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "Your cart is empty or invalid." }, { status: 400 });
  }

  try {
    const origin = request.headers.get("origin") ?? new URL(request.url).origin;
    const session = await createEmbeddedCheckoutSession(input.data, origin);
    return NextResponse.json({ clientSecret: session.client_secret });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout could not be started.";
    return NextResponse.json({ error: message }, { status: message.includes("configured") ? 503 : 400 });
  }
}
