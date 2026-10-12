import { afterEach, describe, expect, it } from "vitest";

import { GET } from "@/app/api/payments/status/route";
import { appendPaymentEvent } from "@/lib/payment-event-store";

const path = `${process.cwd()}/tmp/payment-status-route-test.ndjson`;
const signatureKey = "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF";

afterEach(async () => {
  await import("node:fs/promises").then(({ unlink }) => unlink(path).catch(() => undefined));
  delete process.env.AUTHORIZENET_WEBHOOK_SIGNATURE_KEY;
  delete process.env.PAYMENT_EVENT_LOG_PATH;
});

describe("payment status route", () => {
  it("returns a safe approved status from a persisted webhook event", async () => {
    process.env.AUTHORIZENET_WEBHOOK_SIGNATURE_KEY = signatureKey;
    process.env.PAYMENT_EVENT_LOG_PATH = path;
    await appendPaymentEvent(path, { receivedAt: new Date().toISOString(), eventType: "net.authorize.payment.authcapture.created", transactionId: "123" });

    const response = await GET(new Request("https://adronlaveno.com/api/payments/status?transactionId=123"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "approved", message: "Payment approved. Your order confirmation is being finalized." });
  });
});
