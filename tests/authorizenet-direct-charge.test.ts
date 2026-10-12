import { describe, expect, it } from "vitest";

import { buildAuthorizeNetDirectChargeRequest } from "@/commerce/authorizenet/direct-charge";
import { products } from "@/data/catalog";

describe("Authorize.net direct nonce charge request", () => {
  it("uses opaque payment data and preserves USD totals without card data", async () => {
    const product = products[0]!;
    const variant = product.variants[0]!;
    const request = await buildAuthorizeNetDirectChargeRequest({
      lines: [{ productHandle: product.handle, variantId: variant.id, quantity: 1 }],
      invoiceNumber: "ALTEST123",
      opaqueData: { dataDescriptor: "COMMON.ACCEPT.INAPP.PAYMENT", dataValue: "opaque-nonce" },
      customer: {
        email: "buyer@example.com",
        billing: { firstName: "Ada", lastName: "Buyer", address: "1 Main St", city: "Los Angeles", state: "CA", zip: "90001", country: "USA" },
        shipping: { firstName: "Ada", lastName: "Buyer", address: "1 Main St", city: "Los Angeles", state: "CA", zip: "90001", country: "USA" },
      },
    });

    expect(request.transactionRequest.amount).toBe("26.94");
    expect(request.transactionRequest.payment.opaqueData).toEqual({ dataDescriptor: "COMMON.ACCEPT.INAPP.PAYMENT", dataValue: "opaque-nonce" });
    expect(JSON.stringify(request)).not.toContain("cardNumber");
  });
});
