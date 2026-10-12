import { randomUUID } from "node:crypto";

import { type CheckoutSessionInput, dollarsToCents, shippingAmountForSubtotal } from "@/commerce/checkout-rules";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";
import { parseRuntimeConfig } from "@/config/runtime";

const AUTHORIZE_NET_API_URL = "https://api.authorize.net/xml/v1/request.api";

export type OpaquePaymentData = { dataDescriptor: string; dataValue: string };
export type BillingAddress = { firstName: string; lastName: string; address: string; city: string; state: string; zip: string; country: string };
export type ShippingAddress = BillingAddress & { country: "USA" };

export async function buildAuthorizeNetDirectChargeRequest({ lines, invoiceNumber, opaqueData, customer }: {
  lines: CheckoutSessionInput["lines"];
  invoiceNumber: string;
  opaqueData: OpaquePaymentData;
  customer: { email: string; billing: BillingAddress; shipping: ShippingAddress };
}) {
  let subtotalCents = 0;
  const summary: string[] = [];
  for (const line of lines) {
    const product = await localCatalogRepository.getProduct(line.productHandle);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    if (!product || !variant || variant.inventoryStatus === "out-of-stock") throw new Error("One or more cart items are no longer available.");
    subtotalCents += dollarsToCents(variant.price) * line.quantity;
    summary.push(`${line.quantity} x ${product.title}`);
  }
  const shippingCents = shippingAmountForSubtotal(subtotalCents);
  return {
    merchantAuthentication: { name: "", transactionKey: "" },
    transactionRequest: {
      transactionType: "authCaptureTransaction" as const,
      amount: ((subtotalCents + shippingCents) / 100).toFixed(2),
      payment: { opaqueData },
      order: { invoiceNumber, description: summary.join(" | ").slice(0, 255) },
      tax: { amount: "0.00", name: "Sales tax", description: "Tax not charged" },
      shipping: { amount: (shippingCents / 100).toFixed(2), name: shippingCents ? "Standard shipping" : "Free shipping", description: "US shipping" },
      customer: { email: customer.email },
      billTo: customer.billing,
      shipTo: customer.shipping,
    },
  };
}

export async function createAuthorizeNetDirectCharge(input: CheckoutSessionInput & { opaqueData: OpaquePaymentData; customer: { email: string; billing: BillingAddress; shipping: ShippingAddress } }) {
  const config = parseRuntimeConfig(process.env);
  if (!config.authorizeNetApiLoginId || !config.authorizeNetTransactionKey) throw new Error("Secure payment is unavailable.");
  const request = await buildAuthorizeNetDirectChargeRequest({ lines: input.lines, invoiceNumber: `AL${randomUUID().replaceAll("-", "").slice(0, 18)}`, opaqueData: input.opaqueData, customer: input.customer });
  request.merchantAuthentication = { name: config.authorizeNetApiLoginId, transactionKey: config.authorizeNetTransactionKey };
  const response = await fetch(AUTHORIZE_NET_API_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ createTransactionRequest: request }), signal: AbortSignal.timeout(15_000) });
  const payload = await response.json() as { transactionResponse?: { responseCode?: string; transId?: string }; messages?: { resultCode?: string } };
  return { responseCode: payload.transactionResponse?.responseCode, transactionId: payload.transactionResponse?.transId };
}
