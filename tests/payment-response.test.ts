import { describe, expect, it } from "vitest";

import { customerPaymentMessage } from "@/commerce/authorizenet/payment-response";

describe("hosted payment responses", () => {
  it("maps a declined transaction to a safe customer message", () => {
    expect(customerPaymentMessage({ responseCode: "2" })).toEqual({
      status: "failed",
      message: "Your bank did not approve the payment. Try another card or contact your bank.",
    });
  });

  it("maps an approved transaction to a verification message", () => {
    expect(customerPaymentMessage({ responseCode: "1" })).toEqual({
      status: "approved",
      message: "Payment approved. Your order confirmation is being verified.",
    });
  });
});
