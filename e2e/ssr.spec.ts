import { expect, test } from "@playwright/test";

test("runs a live Node.js health route", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const body = await response.json();
  expect(body).toMatchObject({ status: "ok", runtime: "nodejs", rendering: "dynamic" });
  expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
});

test("does not proxy third-party editorial media through the Node image optimizer", async ({ page }) => {
  await page.goto("/products/undated-weekly-command-planner", { waitUntil: "domcontentloaded" });
  const firstProductImage = page.locator("img").first();
  await expect(firstProductImage).toHaveAttribute("src", /^https:\/\/images\.unsplash\.com\//);
});

test("keeps liveness separate from production readiness", async ({ request }) => {
  const live = await request.get("/api/health");
  expect(live.ok()).toBe(true);

  const ready = await request.get("/api/readiness");
  expect([200, 503]).toContain(ready.status());
  const body = await ready.json();
  expect(body).toHaveProperty("ready");
  expect(body).toHaveProperty("checks");
});
