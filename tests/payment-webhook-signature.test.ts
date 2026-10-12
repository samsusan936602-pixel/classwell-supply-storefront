import { describe, expect, it } from "vitest";

import { createWebhookSignature, isValidWebhookSignature } from "@/commerce/authorizenet/webhook-signature";

describe("payment webhook signature", () => {
  const secret = "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF";
  const body = '{"eventType":"net.authorize.payment.authcapture.created","payload":{"id":"123"}}';

  it("accepts a matching HMAC-SHA512 webhook signature", () => {
    expect(isValidWebhookSignature(body, createWebhookSignature(body, secret), secret)).toBe(true);
  });

  it("uses the gateway's lowercase hexadecimal signature format", () => {
    expect(createWebhookSignature(body, secret)).toMatch(/^sha512=[0-9a-f]+$/);
  });

  it("rejects a modified webhook body", () => {
    expect(isValidWebhookSignature(`${body}x`, createWebhookSignature(body, secret), secret)).toBe(false);
  });
});
