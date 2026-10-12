import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

describe("direct nonce checkout UI", () => {
  it("uses the site card form and does not render a hosted payment iframe", () => {
    const page = readFileSync(resolve(process.cwd(), "src/app/checkout/page.tsx"), "utf8");
    const cardForm = readFileSync(resolve(process.cwd(), "src/components/acceptjs-card-form.tsx"), "utf8");

    expect(page).not.toContain("accept.authorize.net/payment/payment");
    expect(page).not.toContain("iframe");
    expect(cardForm).toContain("https://js.authorize.net/v1/Accept.js");
    expect(cardForm).toContain("Accept.dispatchData");
  });
});
