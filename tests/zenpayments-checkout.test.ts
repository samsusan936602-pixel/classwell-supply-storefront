import { describe, expect, it } from "vitest";

import { buildZenPaymentsHostedFormRequest } from "@/commerce/zenpayments/checkout";
import { products } from "@/data/catalog";

describe("ZenPayments checkout request", () => {
  it("calculates catalog pricing and fixed zero tax on the server", async () => {
    const product = products[0]!;
    const variant = product.variants[0]!;

    const result = await buildZenPaymentsHostedFormRequest({
      lines: [{ productHandle: product.handle, variantId: variant.id, quantity: 1 }],
      dbaId: 375453,
      terminalId: 882081,
      returnUrl: "https://adronlaveno.com/order/complete",
      externalId: "test-order-reference",
    });

    expect(result.amount).toBe(26.94);
    expect(result.feeType).toBe("amount");
    expect(result.fee).toBe(0);
    expect(result.threeds).toBe("Disabled");
    expect(result.dba).toEqual({ id: 375453 });
    expect(result.terminal).toEqual({ id: 882081 });
  });
});
