# International Billing Country Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permit international billing addresses for card verification without allowing international shipping.

**Architecture:** Extend the shared checkout address model so billing accepts an allowlisted country while shipping is pinned to USA. The frontend will select countries for billing and retain a single United States shipping selection; the API passes normalized address data into the existing Authorize.net hosted-form request.

**Tech Stack:** Next.js App Router, React, TypeScript, Zod, Vitest, Authorize.net Accept Hosted.

---

### Task 1: Define and verify address-country rules

**Files:**
- Modify: `tests/authorizenet-checkout.test.ts`
- Modify: `tests/checkout-unavailable.test.ts`

- [ ] **Step 1: Write failing tests**

Add a request fixture with `billing.country: "CAN"` and `shipping.country: "USA"`; assert the resulting gateway `billTo.country` is `CAN`. Add an API test that returns 400 for `shipping.country: "CAN"`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/authorizenet-checkout.test.ts tests/checkout-unavailable.test.ts`

Expected: FAIL because the route currently requires both address countries to be `USA`.

- [ ] **Step 3: Implement minimal validation changes**

In `src/app/api/checkout/session/route.ts`, make billing country accept the checkout country allowlist and keep shipping as `z.literal("USA")`. In `src/commerce/authorizenet/checkout.ts`, allow the billing country type while retaining `shipping.country: "USA"`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/authorizenet-checkout.test.ts tests/checkout-unavailable.test.ts`

Expected: PASS.

### Task 2: Update checkout controls

**Files:**
- Modify: `src/app/checkout/page.tsx`

- [ ] **Step 1: Implement billing and shipping controls**

Render a complete billing-country `<select>` whose option values match the API allowlist. Keep the shipping-country select fixed at `USA` and keep all existing totals, tax, and form submission behavior unchanged.

- [ ] **Step 2: Type-check and build**

Run: `npm run typecheck; npm run build`

Expected: both commands exit 0.

### Task 3: Deploy and verify

**Files:**
- Modify: deployed `/opt/adronlaveno/current` release only

- [ ] **Step 1: Deploy the validated release**

Copy the validated build to the server, restart `adronlaveno.service`, and retain the existing backup procedure.

- [ ] **Step 2: Verify externally**

Request `https://adronlaveno.com/checkout`, `https://adronlaveno.com/api/health`, and POST a non-US billing plus US shipping payload to `/api/checkout/session`; confirm a hosted-form token is returned without submitting or storing card data.
