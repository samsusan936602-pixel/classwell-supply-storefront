import { describe, expect, it } from "vitest";

import { cartLinesToCheckoutInput, dollarsToCents, shippingAmountForSubtotal } from "@/commerce/checkout-rules";
import type { CartLine } from "@/commerce/types";
import { products } from "@/data/catalog";

describe("checkout rules", () => {
  it("keeps pricing in whole USD cents", () => {
    expect(dollarsToCents(18.99)).toBe(1899);
    expect(dollarsToCents(7.95)).toBe(795);
  });

  it("uses the storefront shipping threshold", () => {
    expect(shippingAmountForSubtotal(7499)).toBe(795);
    expect(shippingAmountForSubtotal(7500)).toBe(0);
  });

  it("serializes cart lines without trusting client-side totals", () => {
    const product = products[0]!;
    const variant = product.variants[0]!;
    const input = cartLinesToCheckoutInput([{
      id: "tampered",
      productId: product.id,
      productHandle: product.handle,
      title: product.title,
      image: product.media[0]!.url,
      variant,
      quantity: 2,
      lineTotal: 0,
    } satisfies CartLine]);

    expect(input.lines).toEqual([{ productHandle: product.handle, variantId: variant.id, quantity: 2 }]);
  });

  it("rejects an empty checkout payload", () => {
    expect(() => cartLinesToCheckoutInput([])).toThrow();
  });
});
