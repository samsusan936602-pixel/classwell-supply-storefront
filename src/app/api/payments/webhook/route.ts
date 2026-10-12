import { NextResponse } from "next/server";
import { z } from "zod";

import { isValidWebhookSignature } from "@/commerce/authorizenet/webhook-signature";
import { parseRuntimeConfig } from "@/config/runtime";
import { appendPaymentEvent } from "@/lib/payment-event-store";

const notificationSchema = z.object({
  notificationId: z.string().min(1).max(128),
  eventDate: z.string().optional(),
  eventType: z.string().min(1).max(160),
  payload: z.object({
    entityName: z.literal("transaction"),
    id: z.string().min(1).max(64),
    merchantReferenceId: z.string().max(64).optional(),
    responseCode: z.union([z.string(), z.number()]).optional(),
    authAmount: z.number().finite().nonnegative().optional(),
  }),
});

export async function POST(request: Request) {
  const config = parseRuntimeConfig(process.env);
  if (!config.authorizeNetWebhookSignatureKey || !config.paymentEventLogPath) {
    return NextResponse.json({ error: "Payment webhook is not configured." }, { status: 503 });
  }

  const body = await request.text();
  if (!isValidWebhookSignature(body, request.headers.get("x-anet-signature"), config.authorizeNetWebhookSignatureKey)) {
    return NextResponse.json({ error: "Invalid payment webhook signature." }, { status: 401 });
  }

  let parsed: unknown;
  try { parsed = JSON.parse(body); } catch { return NextResponse.json({ error: "Invalid payment webhook payload." }, { status: 400 }); }
  const notification = notificationSchema.safeParse(parsed);
  if (!notification.success) return NextResponse.json({ error: "Invalid payment webhook payload." }, { status: 400 });

  await appendPaymentEvent(config.paymentEventLogPath, {
    source: "webhook",
    notificationId: notification.data.notificationId,
    eventDate: notification.data.eventDate,
    receivedAt: new Date().toISOString(),
    eventType: notification.data.eventType,
    transactionId: notification.data.payload.id,
    merchantReferenceId: notification.data.payload.merchantReferenceId,
    responseCode: notification.data.payload.responseCode?.toString(),
    amount: notification.data.payload.authAmount,
  });
  return NextResponse.json({ received: true });
}
