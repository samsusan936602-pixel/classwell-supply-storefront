# Payment Result Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace a stuck embedded payment frame with a centered, safe result modal that reflects persisted payment status.

**Architecture:** Extend the payment event log with a transaction-status lookup, expose a safe same-origin status route, and use the iframe transaction response only to start UI state and polling. The signed webhook remains authoritative for lifecycle events.

**Tech Stack:** Next.js App Router, React, TypeScript, Zod, Vitest, file-backed payment event log.

---

### Task 1: Payment status domain helpers

**Files:**
- Create: `src/commerce/authorizenet/payment-status.ts`
- Modify: `src/lib/payment-event-store.ts`
- Test: `tests/payment-status.test.ts`

- [ ] Write failing tests for mapping approved, declined, review, voided, and refunded events to safe customer statuses.
- [ ] Add event-log lookup by transaction ID and status mapping without card data or raw gateway text.
- [ ] Run the focused tests.

### Task 2: Safe status endpoint

**Files:**
- Create: `src/app/api/payments/status/route.ts`
- Test: `tests/payment-status-route.test.ts`

- [ ] Write failing tests for missing transaction IDs, no event, and a persisted approved event.
- [ ] Add a same-origin status route returning only `{ status, message }`.
- [ ] Run route tests.

### Task 3: Centered payment result modal

**Files:**
- Create: `src/components/payment-result-modal.tsx`
- Modify: `src/app/checkout/page.tsx`
- Test: `tests/payment-result-modal.test.tsx`

- [ ] Write a failing test for the modal's approved and declined content.
- [ ] Replace the iframe after `transactResponse` or cancel with the modal, then poll the status endpoint for approved/review states for at most 30 seconds.
- [ ] Ensure retry returns the customer to a fresh checkout form and never reuses a hosted token.

### Task 4: Verify and deploy

**Files:**
- Modify: deployed `/opt/adronlaveno/current` release only

- [ ] Run payment tests, typecheck, and production build.
- [ ] Deploy with a rollback backup, verify signed webhook status endpoint behavior, and verify checkout without card submission.
