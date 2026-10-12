# International Billing Country Design

## Goal

Allow customers to enter an international billing address for card verification while keeping delivery limited to United States addresses.

## Boundaries

- Billing address uses a full country selector and submits its ISO-compatible country value to the Authorize.net hosted form.
- Shipping address remains United States only, preserving the store's delivery policy.
- Currency remains USD, tax remains `$0.00`, and the existing shipping-price calculation is unchanged.
- The embedded payment experience remains the existing ZEN merchant channel via Authorize.net Accept Hosted. No card data is handled by this application.

## Validation

The checkout API accepts a recognized billing country, validates United States postal/state formatting only when the billing country is USA, and requires the shipping country to be USA. The client presents the matching controls and sends those values unchanged.

## Verification

Unit tests prove that a non-US billing address is accepted and forwarded to the hosted gateway request, while non-US shipping is rejected. Existing USA checkout tests continue to pass.
