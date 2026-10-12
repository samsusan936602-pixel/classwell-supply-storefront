# Checkout Validation Feedback Design

## Goal

Replace the misleading customer-facing “cart invalid” response with actionable checkout validation feedback while retaining all cart and address validation rules.

## Behavior

- Empty or malformed cart lines keep a cart-specific error.
- Invalid billing or shipping fields return a generic but specific customer message naming the affected address section and fields; no gateway name or internal schema detail is exposed.
- The checkout page renders this message in its existing alert area.
- The payment request is not sent to the payment provider when validation fails.

## Verification

An invalid US billing state returns a billing-address error, an invalid US shipping state returns a shipping-address error, and a valid current cart reaches hosted-form creation.
