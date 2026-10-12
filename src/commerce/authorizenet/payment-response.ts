type HostedTransactionResponse = { responseCode?: string };

export function customerPaymentMessage(response: HostedTransactionResponse) {
  switch (response.responseCode) {
    case "1":
      return { status: "approved" as const, message: "Payment approved. Your order confirmation is being verified." };
    case "2":
      return { status: "failed" as const, message: "Your bank did not approve the payment. Try another card or contact your bank." };
    case "3":
      return { status: "failed" as const, message: "We could not process the payment. Check your card details and try again." };
    case "4":
      return { status: "review" as const, message: "Your payment is being reviewed. Please do not submit another payment." };
    default:
      return { status: "verifying" as const, message: "Your payment result has not been confirmed. Please do not pay again; contact support to check the transaction." };
  }
}
