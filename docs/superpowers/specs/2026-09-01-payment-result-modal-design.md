# Payment Result Modal Design

## Goal

End the embedded payment frame immediately after a payment response and show a centered, safe customer result modal driven by the persisted webhook state.

## Flow

1. Checkout creates a unique attempt reference before requesting a hosted payment token.
2. The hosted frame returns a transaction response to the client.
3. The client removes the iframe and displays a centered result modal immediately.
4. For approved or review responses, the client polls a safe status endpoint for the matching transaction for up to 30 seconds.
5. The signed webhook stores the authoritative event. The status endpoint maps it to a safe state and message.

## Safety

No card data, raw processor messages, webhook signatures, or merchant credentials are returned to the client. A timed-out verification is not described as a completed payment and never causes another payment submission.

## Modal states

- approved: approval acknowledgement and confirmation state.
- declined: issuer decline or processing failure with a retry path.
- review: payment is under review, with no retry instruction.
- canceled: payment was canceled.
- verifying: webhook result has not arrived within the polling window.
