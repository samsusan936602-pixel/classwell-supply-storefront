import { describe, expect, it } from "vitest";

import { createEmptyCart, reduceCart } from "@/commerce/cart-machine";
import { products } from "@/data/catalog";

describe("cart machine", () => {
  it("adds, updates and removes variant lines with stable totals", () => {
    const product = products[0];
    const variant = product.variants[0];
    let cart = reduceCart(createEmptyCart(), { type: "add", product, variant, quantity: 2 });
    expect(cart.lines).toHaveLength(1);
    expect(cart.itemCount).toBe(2);
    expect(cart.subtotal).toBeCloseTo(variant.price * 2);

    cart = reduceCart(cart, { type: "set-quantity", lineId: cart.lines[0].id, quantity: 3 });
    expect(cart.itemCount).toBe(3);

    cart = reduceCart(cart, { type: "remove", lineId: cart.lines[0].id });
    expect(cart.lines).toHaveLength(0);
    expect(cart.subtotal).toBe(0);
  });
});
