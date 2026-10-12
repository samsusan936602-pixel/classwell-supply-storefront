import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/cart/reprice/route";
import { useCartStore } from "@/stores/cart-store";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("catalog price refresh", () => {
  it("ignores browser prices and preserves quantity with current catalog prices", async () => {
    vi.stubEnv("CLASSWELL_LOCAL_CANDIDATE_PREVIEW", "1");
    const response = await POST(new Request("https://adronlaveno.com/api/cart/reprice", { method: "POST", body: JSON.stringify({ lines: [{ productHandle: "preview-172769", variantId: "preview-172769-preview", quantity: 2, price: 1 }] }) }));
    const cart = await response.json();
    expect(response.status).toBe(200);
    expect(cart.lines[0].quantity).toBe(2);
    expect(cart.lines[0].variant.price).toBe(75.99);
    expect(cart.subtotal).toBe(151.98);
    expect(response.headers.get("cache-control")).toBe("no-store");
    useCartStore.setState({ ...cart, hydrated: false, subtotal: 91.98, lines: [{ ...cart.lines[0], variant: { ...cart.lines[0].variant, price: 45.99 } }] });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(cart), { status: 200 })));
    await useCartStore.getState().refreshPrices();
    expect(useCartStore.getState().subtotal).toBe(151.98);
    expect(useCartStore.getState().lines[0].quantity).toBe(2);
    expect(useCartStore.getState().hydrated).toBe(true);
  });
});
