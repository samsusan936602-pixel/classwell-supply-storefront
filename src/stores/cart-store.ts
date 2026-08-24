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
}

export const useCartStore = create<CartState>()(persist(
  (set) => ({
    ...createEmptyCart(), isOpen: false, hydrated: false,
    add: (product, variant, quantity = 1) => set((state) => ({ ...reduceCart(state, { type: "add", product, variant, quantity }), isOpen: true })),
    setQuantity: (lineId, quantity) => set((state) => reduceCart(state, { type: "set-quantity", lineId, quantity })),
    remove: (lineId) => set((state) => reduceCart(state, { type: "remove", lineId })),
    clear: () => set(() => createEmptyCart()),
    open: () => set({ isOpen: true }), close: () => set({ isOpen: false }), markHydrated: () => set({ hydrated: true }),
  }),
  { name: "classwell-cart", partialize: ({ lines, itemCount, subtotal, currency }) => ({ lines, itemCount, subtotal, currency }), onRehydrateStorage: () => (state) => state?.markHydrated() },
));
