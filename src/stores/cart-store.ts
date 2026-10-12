"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { createEmptyCart, reduceCart } from "@/commerce/cart-machine";
import type { Cart, Product, ProductVariant } from "@/commerce/types";

interface CartState extends Cart {
  isOpen: boolean;
  hydrated: boolean;
  add: (product: Product, variant: ProductVariant, quantity?: number) => void;
  setQuantity: (lineId: string, quantity: number) => void;
  remove: (lineId: string) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
  markHydrated: () => void;
  refreshPrices: () => Promise<void>;
}

export const useCartStore = create<CartState>()(persist(
  (set, get) => ({
    ...createEmptyCart(), isOpen: false, hydrated: false,
    add: (product, variant, quantity = 1) => set((state) => ({ ...reduceCart(state, { type: "add", product, variant, quantity }), isOpen: true })),
    setQuantity: (lineId, quantity) => set((state) => reduceCart(state, { type: "set-quantity", lineId, quantity })),
    remove: (lineId) => set((state) => reduceCart(state, { type: "remove", lineId })),
    clear: () => set(() => createEmptyCart()),
    open: () => set({ isOpen: true }), close: () => set({ isOpen: false }), markHydrated: () => set({ hydrated: true }),
    refreshPrices: async () => {
      const snapshot = get().lines;
      if (!snapshot.length) { set({ hydrated: true }); return; }
      try {
        const response = await fetch("/api/cart/reprice?v=prices-20261009", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines: snapshot.map((line) => ({ productHandle: line.productHandle, variantId: line.variant.id, quantity: line.quantity })) }) });
        if (!response.ok) throw new Error("Cart pricing unavailable");
        const cart = await response.json() as Cart;
        if (get().lines === snapshot) set({ ...cart, hydrated: true });
        else await get().refreshPrices();
      } catch { set({ hydrated: false }); }
    },
  }),
  { name: "classwell-cart", partialize: ({ lines, itemCount, subtotal, currency }) => ({ lines, itemCount, subtotal, currency }), onRehydrateStorage: () => (state) => { void state?.refreshPrices(); } },
));
