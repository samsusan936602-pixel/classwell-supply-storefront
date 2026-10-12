# Checkout Validation Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show accurate checkout validation feedback instead of mislabeling address errors as cart errors.

**Architecture:** Keep Zod as the validation authority in the checkout API route and map its validation issue paths to safe, customer-facing messages. The existing checkout client already renders API errors, so it requires no request-flow change.

**Tech Stack:** Next.js App Router, TypeScript, Zod, Vitest.

---

### Task 1: Cover the incorrect error path

**Files:**
- Modify: `tests/checkout-unavailable.test.ts`
- Modify: `src/app/api/checkout/session/route.ts`

- [ ] **Step 1: Write a failing API test**

POST a valid line with `billing.state: "California"` and assert status 400 and `{ error: "Check your billing address: use a two-letter state code for U.S. addresses." }`.

- [ ] **Step 2: Run the focused test**

Run: `npm test -- tests/checkout-unavailable.test.ts`

Expected: FAIL because the route currently returns `{ error: "Your cart is empty or invalid." }`.

- [ ] **Step 3: Implement safe validation feedback**

Map Zod issue paths beginning with `customer.billing` or `customer.shipping` to a generic address-section error; retain the cart message for line validation and do not expose gateway configuration or Zod internals.

- [ ] **Step 4: Verify and build**

Run: `npm test -- tests/checkout-unavailable.test.ts; npm run typecheck; npm run build`

Expected: all commands exit 0.
