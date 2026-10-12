import { createHmac, timingSafeEqual } from "node:crypto";

export function createWebhookSignature(body: string, signatureKey: string) {
  const digest = createHmac("sha512", Buffer.from(signatureKey, "hex")).update(body, "utf8").digest("hex");
  return `sha512=${digest}`;
}

export function isValidWebhookSignature(body: string, signature: string | null, signatureKey: string) {
  if (!signature) return false;
  const expected = Buffer.from(createWebhookSignature(body, signatureKey), "utf8");
  const received = Buffer.from(signature, "utf8");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
