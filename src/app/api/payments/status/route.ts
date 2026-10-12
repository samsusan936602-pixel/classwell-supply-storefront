import { NextResponse } from "next/server";
import { z } from "zod";

import { paymentStatusFromEvent, paymentStatusFromGatewayStatus } from "@/commerce/authorizenet/payment-status";
import { parseRuntimeConfig } from "@/config/runtime";
import { findLatestPaymentEvent } from "@/lib/payment-event-store";

const querySchema = z.object({ transactionId: z.string().trim().min(1).max(64) });

export async function GET(request: Request) {
  const config = parseRuntimeConfig(process.env);
  if (!config.paymentEventLogPath) return NextResponse.json({ error: "Payment status is unavailable." }, { status: 503 });
  const query = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return NextResponse.json({ error: "Invalid payment status request." }, { status: 400 });
  const event = await findLatestPaymentEvent(config.paymentEventLogPath, query.data.transactionId);
  if (event) return NextResponse.json(paymentStatusFromEvent(event.eventType));
  if (!config.authorizeNetApiLoginId || !config.authorizeNetTransactionKey) return NextResponse.json({ status: "verifying", message: "Payment is being verified." });
  try {
    const response = await fetch("https://api.authorize.net/xml/v1/request.api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ getTransactionDetailsRequest: { merchantAuthentication: { name: config.authorizeNetApiLoginId, transactionKey: config.authorizeNetTransactionKey }, transId: query.data.transactionId } }),
      signal: AbortSignal.timeout(10_000),
    });
    const payload = await response.json() as { transaction?: { transactionStatus?: string } };
    return NextResponse.json(paymentStatusFromGatewayStatus(payload.transaction?.transactionStatus));
  } catch {
    return NextResponse.json({ status: "verifying", message: "Payment is being verified." });
  }
}
