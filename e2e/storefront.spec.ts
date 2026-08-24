import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("browse, choose a variant, add to cart, and enter demo checkout", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Clear the desk/i })).toBeVisible();
  await page.getByRole("link", { name: /Shop the 100-piece catalog/i }).click();
  await expect(page.getByText("100 tools for the work ahead")).toBeVisible();
  await page.locator("article a").first().click();
  await page.getByRole("button", { name: "Paper" }).click();
  await page.getByRole("button", { name: /Add to worktable/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("link", { name: /Continue to demo checkout/i }).click();
  await expect(page.getByRole("heading", { name: "Secure checkout flow" })).toBeVisible();
  await expect(page.getByText(/No card fields/i)).not.toBeVisible();
});

test("GPC keeps optional analytics unavailable", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { configurable: true, get: () => true }));
  await page.goto("/privacy-choices");
  await expect(page.getByText(/Global Privacy Control detected/i)).toBeVisible();
  await expect(page.getByRole("checkbox")).toBeDisabled();
});

test("mobile navigation and reduced motion remain usable", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(page.getByRole("link", { name: "Shop all" })).toBeVisible();
  await page.getByRole("button", { name: "Close navigation" }).click();
});

test("key pages have no serious accessibility findings or horizontal overflow", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("https://images.unsplash.com/**", (route) => route.abort());
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  }
  for (const path of ["/", "/shop/", "/products/undated-weekly-command-planner/", "/checkout/", "/privacy-choices/"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.filter((violation) => ["critical", "serious"].includes(violation.impact ?? ""))).toEqual([]);
  }
});
