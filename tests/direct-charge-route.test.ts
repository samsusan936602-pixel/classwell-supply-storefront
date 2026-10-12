import { describe, expect, it } from "vitest";

import { POST } from "@/app/api/payments/charge/route";

describe("direct payment charge route", () => {
  it("rejects a request without an opaque payment nonce", async () => {
    const response = await POST(new Request("https://adronlaveno.com/api/payments/charge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ productHandle: "test-product", variantId: "test-variant", quantity: 1 }], customer: {} }),
    }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Check your checkout details and try again." });
  });
});
