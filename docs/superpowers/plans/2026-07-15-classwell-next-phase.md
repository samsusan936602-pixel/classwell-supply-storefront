# Classwell Production Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve the completed Node.js SSR storefront while making runtime configuration, catalog publication, backend-integration planning, deployment, and launch verification production-ready in independently testable stages.

**Architecture:** Keep the Next.js App Router UI dependent only on the commerce contracts in `src/commerce/types.ts`. Add strict server-side configuration and catalog boundaries first, record an approved remote commerce contract before planning adapters, and finally harden the Node deployment. The demo adapters remain the default until explicit production endpoints and verified business data are supplied.

**Tech Stack:** Next.js 16 App Router, Node.js runtime, React 19, TypeScript 5.9, Zod 4, Zustand 5, Vitest, Playwright, axe-core.

---

## Execution order and stop gates

Execute Tasks 1–4 first. Task 5 requires approved commerce API contracts. Task 6 requires verified legal and operations data. Task 7 requires a chosen deployment target. Do not invent missing business facts and do not weaken a launch gate to make a build pass.

No task in this plan authorizes bypassing access controls, CAPTCHAs, robots directives, rate limits, license restrictions, or watermarks. Candidate discovery and public publication remain separate stages.

## File structure

### Files to create

- `src/config/runtime.ts` — single validated runtime configuration boundary.
- `tests/runtime-config.test.ts` — tests valid and invalid runtime configuration.
- `src/catalog/candidate-schema.ts` — typed candidate and rights-evidence schemas.
- `src/catalog/publish-candidates.ts` — pure normalization and publication evaluation.
- `tests/catalog-publication.test.ts` — catalog pipeline unit tests.
- `src/app/api/readiness/route.ts` — launch-readiness probe separate from liveness.
- `docs/commerce-api-contract.md` — approved remote contract record; created only after a primary contract is supplied.
- `Dockerfile` — reproducible Node production image after standalone output is enabled.
- `.dockerignore` — deployment build context exclusions.
- `public/.gitkeep` — guarantees the standalone image has a public directory to copy.
- `docs/operations/runbook.md` — build, start, health, rollback, and incident checks.
- `.github/workflows/verify.yml` — CI quality gate if GitHub is selected.

### Files to modify

- `src/lib/site.ts` — consume validated runtime configuration.
- `.env.example` — document all supported non-secret settings.
- `scripts/check-launch-readiness.ts` — reuse the same runtime schema.
- `scripts/catalog/ingest.ts` — parse source pages into typed candidates.
- `scripts/catalog/publish.ts` — emit a typed manifest and audit report atomically.
- `next.config.ts` — standalone output and approved security headers.
- `package.json` — add targeted validation and CI scripts.
- `README.md` — link to the operations runbook.

## Task 1: Freeze and verify the current SSR baseline

**Files:**

- Read: `package.json`
- Read: `next.config.ts`
- Read: `src/app/layout.tsx`
- Read: `src/app/api/health/route.ts`
- Test: `tests/ssr-architecture.test.ts`
- Test: `e2e/ssr.spec.ts`

- [ ] **Step 1: Confirm this is the existing project**

Run:

```powershell
Set-Location 'D:\codex-project\web11'
git branch --show-current
git status --short
```

Expected: branch is `codex/classwell-storefront`; files exist even though the repository currently has no commit.

- [ ] **Step 2: Run the complete baseline**

Run:

```powershell
npm install
npm run verify
npm run test:e2e
```

Expected: `verify` exits 0, SSR check reports Node server files, and all desktop/mobile Playwright tests pass.

- [ ] **Step 3: Stop if the baseline is red**

If any command fails, use `superpowers:systematic-debugging`, identify the first root cause, and restore the baseline before implementing later tasks. Do not update snapshots blindly.

- [ ] **Step 4: Create the initial commit only after user authorization**

Run only when the user explicitly authorizes committing:

```powershell
git add .
git commit -m "feat: establish Classwell Node SSR storefront"
```

Expected: one baseline commit containing the already-verified project.

## Task 2: Add strict server runtime configuration

**Files:**

- Create: `src/config/runtime.ts`
- Create: `tests/runtime-config.test.ts`
- Modify: `src/lib/site.ts`
- Modify: `scripts/check-launch-readiness.ts`
- Modify: `.env.example`

- [ ] **Step 1: Write the failing runtime configuration tests**

Create `tests/runtime-config.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { assertProductionRuntimeConfig, parseRuntimeConfig } from "@/config/runtime";

describe("runtime configuration", () => {
  it("accepts a complete production configuration", () => {
    const config = parseRuntimeConfig({
      NODE_ENV: "production",
      COMMERCE_MODE: "local",
      LEGAL_ENTITY_NAME: "Classwell Supply Co. LLC",
      LEGAL_PHYSICAL_ADDRESS: "100 Example Street, Denver, CO 80202",
      SUPPORT_EMAIL: "support@example.com",
      SUPPORT_PHONE: "+1 303 555 0100",
      RETURNS_WINDOW_DAYS: "30",
    });

    expect(config.returnsWindowDays).toBe(30);
    expect(config.commerceMode).toBe("local");
  });

  it("rejects invalid contact data at the release gate without blocking an environment-neutral build", () => {
    const config = parseRuntimeConfig({
      NODE_ENV: "production",
      COMMERCE_MODE: "local",
      LEGAL_ENTITY_NAME: "",
      LEGAL_PHYSICAL_ADDRESS: "",
      SUPPORT_EMAIL: "hello@classwell.example",
      SUPPORT_PHONE: "",
      RETURNS_WINDOW_DAYS: "30",
    });
    expect(() => assertProductionRuntimeConfig(config)).toThrow();
  });

  it("rejects an invalid returns window during parsing", () => {
    expect(() => parseRuntimeConfig({ RETURNS_WINDOW_DAYS: "0" })).toThrow();
  });
});
```

- [ ] **Step 2: Run the test and verify the red state**

Run:

```powershell
npx vitest run tests/runtime-config.test.ts
```

Expected: FAIL because `src/config/runtime.ts` does not exist.

- [ ] **Step 3: Implement the runtime schema**

Create `src/config/runtime.ts`:

```ts
import { z } from "zod";

const rawRuntimeSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  COMMERCE_MODE: z.enum(["local", "http"]).default("local"),
  COMMERCE_API_URL: z.string().url().optional(),
  LEGAL_ENTITY_NAME: z.string().default(""),
  LEGAL_PHYSICAL_ADDRESS: z.string().default(""),
  SUPPORT_EMAIL: z.string().default("hello@classwell.example"),
  SUPPORT_PHONE: z.string().default(""),
  RETURNS_WINDOW_DAYS: z.coerce.number().int().min(1).max(365).default(30),
});

export function parseRuntimeConfig(input: Record<string, string | undefined>) {
  const raw = rawRuntimeSchema.parse(input);
  if (raw.COMMERCE_MODE === "http" && !raw.COMMERCE_API_URL) {
    throw new Error("COMMERCE_API_URL is required when COMMERCE_MODE=http");
  }
  return {
    nodeEnv: raw.NODE_ENV,
    commerceMode: raw.COMMERCE_MODE,
    commerceApiUrl: raw.COMMERCE_API_URL,
    legalName: raw.LEGAL_ENTITY_NAME,
    physicalAddress: raw.LEGAL_PHYSICAL_ADDRESS,
    supportEmail: raw.SUPPORT_EMAIL,
    supportPhone: raw.SUPPORT_PHONE,
    returnsWindowDays: raw.RETURNS_WINDOW_DAYS,
  } as const;
}

export type RuntimeConfig = ReturnType<typeof parseRuntimeConfig>;

const productionRuntimeSchema = z.object({
  legalName: z.string().min(1),
  physicalAddress: z.string().min(1),
  supportEmail: z.string().email().refine((value) => !value.endsWith(".example")),
  supportPhone: z.string().min(1),
  returnsWindowDays: z.number().int().min(1).max(365),
});

export function assertProductionRuntimeConfig(config: RuntimeConfig) {
  return productionRuntimeSchema.parse(config);
}

export function isProductionRuntimeReady(config: RuntimeConfig) {
  return productionRuntimeSchema.safeParse(config).success;
}
```

- [ ] **Step 4: Make `siteConfig` use the schema**

Replace the direct environment reads in `src/lib/site.ts` with:

```ts
import { isProductionRuntimeReady, parseRuntimeConfig } from "@/config/runtime";

const runtime = parseRuntimeConfig(process.env);

export const siteConfig = {
  name: "Classwell Supply Co.",
  shortName: "Classwell",
  tagline: "Classroom organization for teachers",
  demoEmail: runtime.supportEmail,
  legalName: runtime.legalName,
  physicalAddress: runtime.physicalAddress,
  supportPhone: runtime.supportPhone,
  returnsWindowDays: runtime.returnsWindowDays,
  launchReady: isProductionRuntimeReady(runtime),
} as const;
```

Update `scripts/check-launch-readiness.ts` to import `parseRuntimeConfig` and `assertProductionRuntimeConfig`, call both with `process.env`, and report Zod issue paths/messages without printing submitted values. This separation lets a container image build without embedding deployment data while keeping `npm run build:production` as the release gate.

- [ ] **Step 5: Document the adapter settings**

Append to `.env.example`:

```dotenv
COMMERCE_MODE=local
COMMERCE_API_URL=
```

- [ ] **Step 6: Verify the implementation**

Run:

```powershell
npx vitest run tests/runtime-config.test.ts tests/compliance.test.ts
npm run typecheck
npm run lint
```

Expected: all commands exit 0.

- [ ] **Step 7: Commit after authorization**

```powershell
git add src/config/runtime.ts tests/runtime-config.test.ts src/lib/site.ts scripts/check-launch-readiness.ts .env.example
git commit -m "feat: validate Classwell runtime configuration"
```

## Task 3: Make catalog candidate publication typed and auditable

**Files:**

- Create: `src/catalog/candidate-schema.ts`
- Create: `src/catalog/publish-candidates.ts`
- Create: `tests/catalog-publication.test.ts`
- Modify: `scripts/catalog/ingest.ts`
- Modify: `scripts/catalog/publish.ts`
- Modify: `data/candidates/README.md`

- [ ] **Step 1: Write failing publication tests**

Create `tests/catalog-publication.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { evaluateCandidate } from "@/catalog/publish-candidates";

const approved = {
  id: "candidate-1",
  sourceUrl: "https://supplier.example/products/planner",
  fetchedAt: "2026-07-15T00:00:00.000Z",
  title: "Teacher Weekly Planner",
  sku: "SUP-PLN-001",
  category: "teacher-planners",
  price: 24.99,
  currency: "USD",
  productAudience: "adult-educator",
  rights: {
    status: "supplier-authorized",
    evidenceUrl: "https://supplier.example/feed-terms",
    reviewedBy: "catalog-owner@example.com",
    reviewedAt: "2026-07-15T01:00:00.000Z",
  },
  media: [1, 2, 3].map((index) => ({
    url: `https://cdn.supplier.example/planner-${index}.jpg`,
    altText: `Teacher Weekly Planner view ${index}`,
    width: 1600,
    height: 1600,
    rightsStatus: "supplier-authorized",
  })),
};

describe("catalog publication", () => {
  it("accepts a reviewed adult-educator candidate", () => {
    expect(evaluateCandidate(approved).ok).toBe(true);
  });

  it("rejects unverified rights and children products", () => {
    expect(evaluateCandidate({
      ...approved,
      productAudience: "unknown",
      rights: { ...approved.rights, status: "unverified" },
    }).ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run the tests and verify failure**

Run:

```powershell
npx vitest run tests/catalog-publication.test.ts
```

Expected: FAIL because the catalog publication modules do not exist.

- [ ] **Step 3: Define the candidate schema**

Create `src/catalog/candidate-schema.ts` with Zod schemas for:

```ts
import { z } from "zod";

export const candidateRightsStatus = z.enum([
  "licensed",
  "supplier-authorized",
  "open-license",
  "original-generated",
  "unverified",
]);

export const candidateSchema = z.object({
  id: z.string().min(1),
  sourceUrl: z.string().url(),
  fetchedAt: z.string().datetime(),
  title: z.string().min(1),
  sku: z.string().min(1),
  category: z.enum([
    "teacher-planners",
    "classroom-labels",
    "dry-erase-tools",
    "classroom-organization",
    "bulletin-board-kits",
  ]),
  price: z.number().min(9.99).max(79.99),
  currency: z.literal("USD"),
  productAudience: z.enum(["adult-educator", "unknown", "child-directed"]),
  rights: z.object({
    status: candidateRightsStatus,
    evidenceUrl: z.string().url(),
    reviewedBy: z.string().email(),
    reviewedAt: z.string().datetime(),
  }),
  media: z.array(z.object({
    url: z.string().url(),
    altText: z.string().min(1),
    width: z.number().int().min(1200),
    height: z.number().int().min(1200),
    rightsStatus: candidateRightsStatus,
  })).min(3),
});

export type CatalogCandidate = z.infer<typeof candidateSchema>;
```

- [ ] **Step 4: Implement pure publication evaluation**

Create `src/catalog/publish-candidates.ts`:

```ts
import { candidateSchema, type CatalogCandidate } from "@/catalog/candidate-schema";

const publishableRights = new Set(["licensed", "supplier-authorized", "open-license", "original-generated"]);

export function evaluateCandidate(input: unknown): { ok: boolean; reasons: string[]; candidate?: CatalogCandidate } {
  const parsed = candidateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reasons: parsed.error.issues.map((issue) => issue.message) };
  const reasons: string[] = [];
  if (parsed.data.productAudience !== "adult-educator") reasons.push("Product audience is not adult-educator");
  if (!publishableRights.has(parsed.data.rights.status)) reasons.push("Candidate rights are not publishable");
  if (parsed.data.media.some((item) => !publishableRights.has(item.rightsStatus))) reasons.push("Media rights are not publishable");
  return { ok: reasons.length === 0, reasons, candidate: parsed.data };
}
```

- [ ] **Step 5: Update CLI behavior**

Change `scripts/catalog/ingest.ts` so ingestion records raw public facts and provenance but never assigns a publishable rights status automatically. Change `scripts/catalog/publish.ts` to parse every reviewed record through `evaluateCandidate`, write accepted records to `publishable.json`, and write rejected IDs plus reasons to `publication-report.json`. Write to temporary files first, then rename, so interrupted execution cannot leave a partial manifest.

- [ ] **Step 6: Verify the candidate boundary**

Run:

```powershell
npx vitest run tests/catalog-publication.test.ts tests/catalog.test.ts tests/compliance.test.ts
npm run catalog:validate
npm run typecheck
```

Expected: tests and type checking pass; the public 100-item demo catalog remains unchanged until approved candidates exist.

- [ ] **Step 7: Commit after authorization**

```powershell
git add src/catalog tests/catalog-publication.test.ts scripts/catalog data/candidates/README.md
git commit -m "feat: add audited catalog publication boundary"
```

## Task 4: Add a runtime readiness endpoint

**Files:**

- Create: `src/app/api/readiness/route.ts`
- Modify: `scripts/check-launch-readiness.ts`
- Modify: `e2e/ssr.spec.ts`

- [ ] **Step 1: Write the failing readiness E2E expectation**

Append to `e2e/ssr.spec.ts`:

```ts
test("keeps liveness separate from production readiness", async ({ request }) => {
  const live = await request.get("/api/health");
  expect(live.ok()).toBe(true);

  const ready = await request.get("/api/readiness");
  expect([200, 503]).toContain(ready.status());
  const body = await ready.json();
  expect(body).toHaveProperty("ready");
  expect(body).toHaveProperty("checks");
});
```

- [ ] **Step 2: Run the targeted E2E test and verify failure**

Run:

```powershell
npm run build
npx playwright test e2e/ssr.spec.ts --grep "readiness"
```

Expected: FAIL with 404 because `/api/readiness` does not exist.

- [ ] **Step 3: Implement readiness without leaking configuration**

Create `src/app/api/readiness/route.ts`. It must return only boolean check names, never addresses, emails, tokens, URLs, stack traces, or raw Zod errors:

```ts
import { evaluateLaunchReadiness } from "@/compliance/publish-gate";
import { siteConfig } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const result = evaluateLaunchReadiness({
    legalName: siteConfig.legalName,
    physicalAddress: siteConfig.physicalAddress,
    supportEmail: siteConfig.demoEmail,
    supportPhone: siteConfig.supportPhone,
    returnsWindowDays: siteConfig.returnsWindowDays,
  });
  return Response.json(
    { ready: result.ok, checks: { legalConfiguration: result.ok } },
    { status: result.ok ? 200 : 503, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
```

- [ ] **Step 4: Verify liveness and readiness**

Run:

```powershell
npm run build
npx playwright test e2e/ssr.spec.ts
```

Expected: `/api/health` remains 200; `/api/readiness` is 503 with demo configuration and becomes 200 only with complete verified production environment values.

- [ ] **Step 5: Commit after authorization**

```powershell
git add src/app/api/readiness/route.ts e2e/ssr.spec.ts scripts/check-launch-readiness.ts
git commit -m "feat: expose non-sensitive launch readiness"
```

## Task 5: Capture the real commerce contract and create its implementation plan

**Stop gate:** The user must provide or approve the actual catalog, cart, auth, checkout, and consent API contracts. Do not write HTTP adapters, invent endpoint paths, or claim integration before this gate is satisfied.

**Files:**

- Create: `docs/commerce-api-contract.md`
- Create after contract approval: `docs/superpowers/plans/2026-07-15-classwell-commerce-integration.md`

- [ ] **Step 1: Obtain a primary contract source**

Accept one of: an approved OpenAPI document, the selected Shopify Storefront GraphQL API version and official schema, or backend documentation owned by the user. If none is available, report this task as blocked and stop; Tasks 6–8 may still proceed independently.

- [ ] **Step 2: Record the contract without secrets**

Create `docs/commerce-api-contract.md` with exact operation names, request fields, response fields, authentication location, pagination, timeout, cache policy, error shape, rate limits, webhook/event behavior, and idempotency requirements. Reference the primary source and its version. Do not paste access tokens, customer data, or private keys.

- [ ] **Step 3: Map the approved contract to existing interfaces**

For each approved remote operation, record which method of `CatalogRepository`, `CartGateway`, `AuthGateway`, `CheckoutGateway`, or `ConsentGateway` it implements. Identify any required contract change explicitly; do not silently widen the page-level types.

- [ ] **Step 4: Write a separate executable integration plan**

Use `superpowers:writing-plans` to create `docs/superpowers/plans/2026-07-15-classwell-commerce-integration.md`. That plan must include exact URLs or GraphQL operations from the approved source, Zod response schemas, failing tests, adapter implementation, local fallback tests, secret boundaries, retry/idempotency behavior, commands, expected output, and commit checkpoints.

- [ ] **Step 5: Review the plan before implementation**

Confirm that no server credential uses a `NEXT_PUBLIC_*` name, client components cannot import the server HTTP client, remote data is validated before reaching pages, and the existing local demo mode remains testable.

- [ ] **Step 6: Commit contract documentation only after authorization**

```powershell
git add docs/commerce-api-contract.md docs/superpowers/plans
git commit -m "docs: define Classwell commerce integration"
```

## Task 6: Insert verified business data and finalize policies

**Prerequisite:** The business owner supplies verified legal and operating facts. Never fabricate them.

**Files:**

- Modify: deployment environment variables, not committed `.env` files
- Modify: `src/data/policies.ts`
- Modify: `src/app/contact/page.tsx`
- Modify: `docs/compliance-basis.md`
- Test: `tests/compliance.test.ts`
- Test: `e2e/storefront.spec.ts`

- [ ] **Step 1: Obtain the facts**

Required inputs are legal entity name, Colorado physical address, support email, support phone, fulfillment origins, served states, handling times, shipping services, return window, return address, refund timing, warranty terms, privacy request channel, and marketing email provider.

- [ ] **Step 2: Write policy consistency tests**

Add assertions that every policy and contact page reads the same `siteConfig` entity/contact values, the return window is consistent, and no `.example`, unresolved marker, dummy phone, or placeholder address appears in a production build.

- [ ] **Step 3: Update policy copy from verified facts**

Keep tax and Colorado Retail Delivery Fee computed by the future address-aware backend. Do not hard-code a fee rate. Preserve the FTC delay-consent/refund flow requirements and the adult-educator product classification boundary.

- [ ] **Step 4: Run the launch gate with real deployment environment values**

Run:

```powershell
npm run build:production
```

Expected: passes only when all required verified values are present.

- [ ] **Step 5: Obtain professional review**

Record the review date, reviewer role, scope, and approved policy version in an internal release record. Do not state that the site is legally approved based only on automated tests.

- [ ] **Step 6: Commit code and public policy changes after authorization**

```powershell
git add src/data/policies.ts src/app/contact/page.tsx docs/compliance-basis.md tests/compliance.test.ts e2e/storefront.spec.ts
git commit -m "docs: align policies with verified operations"
```

Do not commit environment secrets or private legal review records.

## Task 7: Harden and package the Node.js SSR deployment

**Prerequisite:** Choose the deployment target: container/VM, Vercel, or another Node-compatible host. The following steps are for a container or VM running Node.

**Files:**

- Modify: `next.config.ts`
- Create: `Dockerfile`
- Create: `.dockerignore`
- Create: `docs/operations/runbook.md`
- Modify: `README.md`
- Modify: `tests/ssr-architecture.test.ts`

- [ ] **Step 1: Write a failing standalone build assertion**

Add to `tests/ssr-architecture.test.ts`:

```ts
it("builds a standalone Node deployment bundle", () => {
  expect(nextConfig.output).toBe("standalone");
});
```

- [ ] **Step 2: Verify the test fails**

Run:

```powershell
npx vitest run tests/ssr-architecture.test.ts
```

Expected: FAIL because `nextConfig.output` is not yet `standalone`.

- [ ] **Step 3: Enable standalone Node output**

Replace `next.config.ts` with the following. `output: "standalone"` is a Node server bundle, not `output: "export"`:

```ts
import type { NextConfig } from "next";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob: https://images.unsplash.com",
  "font-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default nextConfig;
```

If later integrations require third-party origins, add only their exact origins and add an E2E assertion for the affected flow. Do not use wildcard origins.

- [ ] **Step 4: Add a multi-stage Dockerfile**

Create an empty `public/.gitkeep`, then create `Dockerfile`:

```dockerfile
FROM node:20-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run verify

FROM node:20-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
```

Create `.dockerignore`:

```text
.git
.next
node_modules
playwright-report
test-results
artifacts
.env*
!.env.example
data/candidates/*.json
```

- [ ] **Step 5: Test security headers**

Append to `e2e/ssr.spec.ts`:

```ts
test("serves baseline security headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(response.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});
```

Run the test once before the header implementation to confirm it fails, then again after Step 3 to confirm it passes.

- [ ] **Step 6: Write the operations runbook**

Document exact build/start commands, required environment names, liveness versus readiness, log inspection, rollback to the previous image digest, catalog rollback, and the rule that `/api/readiness` must be 200 before routing customer traffic.

- [ ] **Step 7: Verify the deployment artifact**

Run:

```powershell
npm run verify
npm run test:e2e
docker build -t classwell-storefront:local .
docker run --rm -p 4173:3000 --env-file .env.production classwell-storefront:local
```

In a second terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:4173/api/health
Invoke-WebRequest http://127.0.0.1:4173/api/readiness -SkipHttpErrorCheck
```

Expected: health is 200; readiness reflects the actual launch configuration.

- [ ] **Step 8: Commit after authorization**

```powershell
git add next.config.ts Dockerfile .dockerignore public/.gitkeep docs/operations/runbook.md README.md tests/ssr-architecture.test.ts e2e/ssr.spec.ts
git commit -m "build: package Classwell Node SSR deployment"
```

## Task 8: Add continuous verification and final acceptance

**Files:**

- Create: `.github/workflows/verify.yml` if GitHub is the selected host
- Modify: `package.json`
- Test: `e2e/storefront.spec.ts`

- [ ] **Step 1: Add a release verification script**

Add this script to `package.json`:

```json
"verify:release": "npm run build:production && npm run check:ssr && npm run test:e2e"
```

The existing `build:production` command remains the real-data launch gate. Do not put fake legal values in CI merely to make `verify:release` green.

- [ ] **Step 2: Add an internal-link E2E check**

Append to `e2e/storefront.spec.ts`:

```ts
test("homepage internal links resolve", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page.locator('a[href^="/"]').evaluateAll((links) =>
    [...new Set(links.map((link) => (link as HTMLAnchorElement).getAttribute("href")).filter(Boolean))] as string[],
  );
  for (const href of hrefs) {
    const response = await request.get(href);
    expect(response.status(), href).toBeLessThan(400);
  }
});
```

- [ ] **Step 3: Configure CI**

If GitHub is the chosen host, create `.github/workflows/verify.yml`:

```yaml
name: verify
on:
  pull_request:
  push:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run verify
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-failure-artifacts
          path: |
            playwright-report
            test-results
          retention-days: 7
```

The release environment runs the following separately with verified protected environment variables:

```powershell
npm run verify:release
```

Upload Playwright traces only on failure. Do not upload `.env`, candidate raw pages, rights review records, or customer data.

- [ ] **Step 4: Run manual acceptance**

Verify keyboard-only use, visible focus, screen-reader names, 200% zoom, 375/768/1280/1440 widths, reduced motion, GPC, cart persistence, variant updates, and all policy links. Test with third-party media unavailable so core shopping content remains usable.

- [ ] **Step 5: Run performance acceptance**

Against the production Node build, target mobile Lighthouse Performance at least 90, Accessibility at least 95, LCP at most 2.5 seconds, and CLS at most 0.1. Record the URL, build ID, device profile, and measurement date.

- [ ] **Step 6: Create the release record**

Record the Git commit, image digest or deployment ID, catalog manifest hash, verified legal configuration version, test results, known limitations, rollback target, and approver. A green automated suite does not override a failed legal, catalog-rights, or readiness gate.

- [ ] **Step 7: Commit after authorization**

```powershell
git add package.json package-lock.json e2e/storefront.spec.ts .github/workflows/verify.yml
git commit -m "ci: verify Classwell SSR releases"
```

## Plan self-review

- Spec coverage: Node SSR is preserved; runtime config, catalog rights, adapter boundaries, legal data, deployment, accessibility, privacy, and final tests each have a dedicated task.
- Publication boundary: candidate discovery never implies publication; explicit rights evidence and named review remain mandatory.
- Type consistency: plan uses the existing `Product`, `ProductVariant`, `Cart`, and gateway names from `src/commerce/types.ts`.
- Launch integrity: no task instructs removal of the existing production gates or creation of fake legal/business facts.
