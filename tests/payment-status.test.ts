import { describe, expect, it } from "vitest";

import { paymentStatusFromEvent, paymentStatusFromGatewayStatus } from "@/commerce/authorizenet/payment-status";

describe("payment event status", () => {
  it("maps a captured payment event to an approved customer state", () => {
    expect(paymentStatusFromEvent("net.authorize.payment.authcapture.created")).toEqual({
      status: "approved",
      message: "Payment approved. Your order confirmation is being finalized.",
    });
  });

  it("maps a fraud decline to a safe declined customer state", () => {
    expect(paymentStatusFromEvent("net.authorize.payment.fraud.declined")).toEqual({
      status: "declined",
      message: "Payment could not be approved. Please use another payment method or contact your bank.",
    });
  });

  it("maps a captured pending settlement transaction to an approved state", () => {
    expect(paymentStatusFromGatewayStatus("capturedPendingSettlement")).toEqual({
      status: "approved",
      message: "Payment approved. Your order confirmation is being finalized.",
    });
  });
});
