import { NextResponse } from "next/server";
import { checkoutSessionInputSchema } from "@/commerce/checkout-rules";
import { createEmptyCart, reduceCart } from "@/commerce/cart-machine";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const input = checkoutSessionInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid cart." }, { status: 400 });
  let cart = createEmptyCart();
  for (const line of input.data.lines) {
    const product = await localCatalogRepository.getProduct(line.productHandle);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    if (!product || !variant) return NextResponse.json({ error: "A cart item is no longer available." }, { status: 409 });
    cart = reduceCart(cart, { type: "add", product, variant, quantity: line.quantity });
  }
  return NextResponse.json(cart, { headers: { "Cache-Control": "no-store" } });
}
