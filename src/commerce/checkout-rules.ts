import { z } from "zod";

import type { CartLine } from "@/commerce/types";

export const FREE_SHIPPING_THRESHOLD_CENTS = 7500;
export const STANDARD_SHIPPING_CENTS = 795;

const checkoutLineSchema = z.object({
  productHandle: z.string().min(1),
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(25),
});

export const checkoutSessionInputSchema = z.object({
  lines: z.array(checkoutLineSchema).min(1),
});

export type CheckoutSessionInput = z.infer<typeof checkoutSessionInputSchema>;

export function dollarsToCents(amount: number) {
  return Math.round(amount * 100);
}

export function shippingAmountForSubtotal(subtotalCents: number) {
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
}

export function cartLinesToCheckoutInput(lines: CartLine[]): CheckoutSessionInput {
  return checkoutSessionInputSchema.parse({
    lines: lines.map((line) => ({
      productHandle: line.productHandle,
      variantId: line.variant.id,
      quantity: line.quantity,
    })),
  });
}
