import { describe, expect, it } from "vitest";

import { evaluateLaunchReadiness, evaluateProductForPublish } from "@/compliance/publish-gate";
import { products } from "@/data/catalog";

describe("publishing gates", () => {
  it("blocks products with unverified media or a child-toy classification", () => {
    const product = structuredClone(products[0]);
    product.media[0].rightsStatus = "unverified";
    expect(evaluateProductForPublish(product).ok).toBe(false);

    product.media[0].rightsStatus = "open-license";
    product.complianceClassification = "children-toy";
    expect(evaluateProductForPublish(product).ok).toBe(false);
  });

  it("keeps the production launch blocked while legal details are placeholders", () => {
    const result = evaluateLaunchReadiness({
      legalName: "",
      physicalAddress: "",
      supportEmail: "hello@example.invalid",
      supportPhone: "",
      returnsWindowDays: 7,
    });
    expect(result.ok).toBe(false);
    expect(result.reasons).toContain("Missing legal company name");
  });
});
