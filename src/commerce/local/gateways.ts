"use client";

import type { AuthGateway, CheckoutGateway, ConsentGateway } from "@/commerce/types";

const wait = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

export const localAuthGateway: AuthGateway = {
  async login({ email, password }) {
    await wait();
    if (!email.includes("@") || password.length < 8) return { ok: false, message: "Use a valid email and at least 8 characters." };
    return { ok: true, message: "Welcome back to your ADRON LAVENO workspace." };
  },
  async register({ email, password }) {
    await wait();
    if (!email.includes("@") || password.length < 8) return { ok: false, message: "Check your email and password." };
    return { ok: true, message: "Your ADRON LAVENO workspace is ready." };
  },
  async recover(email) {
    await wait();
    return email.includes("@")
      ? { ok: true, message: "Password reset instructions are on their way." }
      : { ok: false, message: "Enter a valid email address." };
  },
  async logout() { await wait(100); },
};

export const localCheckoutGateway: CheckoutGateway = {
  async quote({ state, subtotal }) {
    await wait(200);
    const shipping = subtotal >= 75 ? 0 : 7.95;
    return { shipping, estimatedTax: state ? null : null, retailDeliveryFee: null, totalBeforeTax: Number((subtotal + shipping).toFixed(2)) };
  },
  async placeDemoOrder() {
    await wait(600);
    return { orderNumber: `CW-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, charged: false };
  },
};

export const localConsentGateway: ConsentGateway = {
  async read() {
    const gpc = this.detectGpc();
    if (typeof window === "undefined") return { analytics: false, advertising: false, gpc };
    const saved = window.localStorage.getItem("classwell-consent");
    return saved ? { ...JSON.parse(saved), gpc } : { analytics: false, advertising: false, gpc };
  },
  async save(input) {
    if (typeof window !== "undefined") window.localStorage.setItem("classwell-consent", JSON.stringify(input));
  },
  detectGpc() {
    if (typeof navigator === "undefined") return false;
    return Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl);
  },
};
