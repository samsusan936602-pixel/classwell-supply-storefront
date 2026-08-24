import type { Cart, Product, ProductVariant } from "@/commerce/types";

export type CartAction =
  | { type: "add"; product: Product; variant: ProductVariant; quantity: number }
  | { type: "set-quantity"; lineId: string; quantity: number }
  | { type: "remove"; lineId: string }
  | { type: "clear" };

export function createEmptyCart(): Cart {
  return { lines: [], itemCount: 0, subtotal: 0, currency: "USD" };
}

function derive(cart: Cart): Cart {
  const lines = cart.lines.map((line) => ({ ...line, lineTotal: Number((line.variant.price * line.quantity).toFixed(2)) }));
  return {
    ...cart,
    lines,
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    subtotal: Number(lines.reduce((total, line) => total + line.lineTotal, 0).toFixed(2)),
  };
}

export function reduceCart(cart: Cart, action: CartAction): Cart {
  if (action.type === "clear") return createEmptyCart();
  if (action.type === "remove") return derive({ ...cart, lines: cart.lines.filter((line) => line.id !== action.lineId) });
  if (action.type === "set-quantity") {
    if (action.quantity <= 0) return reduceCart(cart, { type: "remove", lineId: action.lineId });
    return derive({ ...cart, lines: cart.lines.map((line) => line.id === action.lineId ? { ...line, quantity: action.quantity } : line) });
  }

  const lineId = `${action.product.id}:${action.variant.id}`;
  const existing = cart.lines.find((line) => line.id === lineId);
  if (existing) {
    return derive({ ...cart, lines: cart.lines.map((line) => line.id === lineId ? { ...line, quantity: line.quantity + action.quantity } : line) });
  }

  return derive({
    ...cart,
    lines: [...cart.lines, {
      id: lineId,
      productId: action.product.id,
      productHandle: action.product.handle,
      title: action.product.title,
      image: action.product.media[0].url,
      variant: action.variant,
      quantity: action.quantity,
      lineTotal: 0,
    }],
  });
}
