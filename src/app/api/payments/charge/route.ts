import { NextResponse } from "next/server";
import { z } from "zod";

import { createAuthorizeNetDirectCharge } from "@/commerce/authorizenet/direct-charge";
import { customerPaymentMessage } from "@/commerce/authorizenet/payment-response";
import { isBillingCountryCode } from "@/commerce/checkout-countries";
import { checkoutSessionInputSchema } from "@/commerce/checkout-rules";
import { parseRuntimeConfig } from "@/config/runtime";
import { appendPaymentEvent } from "@/lib/payment-event-store";

const recipientSchema = z.object({ firstName: z.string().trim().min(1).max(60), lastName: z.string().trim().min(1).max(60), address: z.string().trim().min(1).max(120), city: z.string().trim().min(1).max(80) });
const shippingSchema = recipientSchema.extend({ state: z.string().trim().length(2).transform((value) => value.toUpperCase()), zip: z.string().trim().regex(/^\d{5}(?:-\d{4})?$/), country: z.literal("USA") });
const billingSchema = recipientSchema.extend({ state: z.string().trim().min(1).max(60), zip: z.string().trim().min(1).max(20), country: z.string().trim().transform((value) => value.toUpperCase()).refine(isBillingCountryCode) });
const inputSchema = checkoutSessionInputSchema.extend({
  opaqueData: z.object({ dataDescriptor: z.string().trim().min(1).max(80), dataValue: z.string().trim().min(1).max(4096) }),
  customer: z.object({ email: z.string().trim().email(), billing: billingSchema, shipping: shippingSchema }),
});

export async function POST(request: Request) {
  const config = parseRuntimeConfig(process.env);
  const origin = request.headers.get("origin");
  if (origin && origin !== config.siteUrl) return NextResponse.json({ error: "Invalid checkout origin." }, { status: 403 });
  const input = inputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Check your checkout details and try again." }, { status: 400 });
  try {
    const charge = await createAuthorizeNetDirectCharge(input.data);
    const raw = customerPaymentMessage({ responseCode: charge.responseCode });
    const status = raw.status === "failed" ? "declined" : raw.status;
    if (charge.transactionId && config.paymentEventLogPath) {
      const eventType = `payment.charge.${status}`;
      try {
        await appendPaymentEvent(config.paymentEventLogPath, { source: "charge_response", receivedAt: new Date().toISOString(), eventType, transactionId: charge.transactionId, responseCode: charge.responseCode });
      } catch {
        console.error("Payment audit write failed", { transactionId: charge.transactionId, status });
      }
    }
    return NextResponse.json({ status, message: raw.message, transactionId: charge.transactionId ?? null });
  } catch {
    return NextResponse.json({ status: "verifying", message: "Your payment result has not been confirmed. Please do not pay again; contact support to check the transaction." }, { status: 202 });
  }
}
