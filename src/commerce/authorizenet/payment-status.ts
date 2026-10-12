export type CustomerPaymentStatus = "approved" | "declined" | "review" | "voided" | "refunded" | "verifying";

export function paymentStatusFromEvent(eventType: string): { status: CustomerPaymentStatus; message: string } {
  if (eventType === "payment.charge.approved") return { status: "approved", message: "Payment approved." };
  if (eventType === "payment.charge.declined") return { status: "declined", message: "Payment was not approved. Contact your bank or use another payment method." };
  if (eventType === "payment.charge.review") return { status: "review", message: "Your payment is being reviewed. Please do not submit another payment." };
  if (eventType === "net.authorize.payment.authcapture.created" || eventType === "net.authorize.payment.capture.created") {
    return { status: "approved", message: "Payment approved. Your order confirmation is being finalized." };
  }
  if (eventType === "net.authorize.payment.fraud.held") {
    return { status: "review", message: "Your payment is being reviewed. Please do not submit another payment." };
  }
  if (eventType === "net.authorize.payment.fraud.declined") {
    return { status: "declined", message: "Payment could not be approved. Please use another payment method or contact your bank." };
  }
  if (eventType === "net.authorize.payment.void.created") {
    return { status: "voided", message: "This payment was canceled before settlement." };
  }
  if (eventType === "net.authorize.payment.refund.created") {
    return { status: "refunded", message: "This payment has been refunded." };
  }
  return { status: "verifying", message: "Payment is being verified." };
}

export function paymentStatusFromGatewayStatus(transactionStatus: string | undefined) {
  if (transactionStatus === "capturedPendingSettlement" || transactionStatus === "settledSuccessfully") {
    return { status: "approved" as const, message: "Payment approved. Your order confirmation is being finalized." };
  }
  if (transactionStatus === "declined") {
    return { status: "declined" as const, message: "Your bank did not approve the payment. Try another card or contact your bank." };
  }
  if (transactionStatus === "underReview") {
    return { status: "review" as const, message: "Your payment is being reviewed. Please do not submit another payment." };
  }
  if (transactionStatus === "voided") return { status: "voided" as const, message: "This payment was canceled before settlement." };
  if (transactionStatus === "refundPendingSettlement" || transactionStatus === "refundSettledSuccessfully") return { status: "refunded" as const, message: "This payment has been refunded." };
  return { status: "verifying" as const, message: "Payment is being verified." };
}
