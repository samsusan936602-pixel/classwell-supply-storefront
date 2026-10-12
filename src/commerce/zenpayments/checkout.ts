import { randomUUID } from "node:crypto";

import { type CheckoutSessionInput, dollarsToCents, shippingAmountForSubtotal } from "@/commerce/checkout-rules";
import { localCatalogRepository } from "@/commerce/local/catalog-repository";
import { parseRuntimeConfig } from "@/config/runtime";

const ZENPAYMENTS_HOSTED_FORM_URL = "https://zendashboard.com/api/gateway/hosted-form";

export type ZenPaymentsHostedFormRequest = {
  dba: { id: number };
  terminal: { id: number };
  threeds: "Disabled";
  amount: number;
  feeType: "amount";
  fee: number;
  externalId: string;
  origin: "WEB";
  returnUrl: string;
  returnUrlNavigation: "top";
  useLogo: "Yes";
  visibleNote: "No";
  requestContactInfo: "Yes";
  requestBillingInfo: "Yes";
  requestShippingInfo: "Yes";
  sendReceipt: "No";
};

export async function buildZenPaymentsHostedFormRequest({
  lines,
  dbaId,
  terminalId,
  returnUrl,
  externalId,
}: {
  lines: CheckoutSessionInput["lines"];
  dbaId: number;
  terminalId: number;
  returnUrl: string;
  externalId: string;
}): Promise<ZenPaymentsHostedFormRequest> {
  let subtotalCents = 0;

  for (const line of lines) {
    const product = await localCatalogRepository.getProduct(line.productHandle);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    if (!product || !variant || variant.inventoryStatus === "out-of-stock") {
      throw new Error("One or more cart items are no longer available.");
    }
    subtotalCents += dollarsToCents(variant.price) * line.quantity;
  }

  const shippingCents = shippingAmountForSubtotal(subtotalCents);
  return {
    dba: { id: dbaId },
    terminal: { id: terminalId },
    threeds: "Disabled",
    amount: (subtotalCents + shippingCents) / 100,
    feeType: "amount",
    fee: 0,
    externalId,
    origin: "WEB",
    returnUrl,
    returnUrlNavigation: "top",
    useLogo: "Yes",
    visibleNote: "No",
    requestContactInfo: "Yes",
    requestBillingInfo: "Yes",
    requestShippingInfo: "Yes",
    sendReceipt: "No",
  };
}

export async function createZenPaymentsHostedForm(input: CheckoutSessionInput) {
  const config = parseRuntimeConfig(process.env);
  if (!config.zenPaymentsAccessToken || !config.zenPaymentsDbaId || !config.zenPaymentsTerminalId) {
    throw new Error("ZenPayments is not configured.");
  }

  const returnUrl = new URL("/order/complete?provider=zenpayments", config.siteUrl).toString();
  const request = await buildZenPaymentsHostedFormRequest({
    lines: input.lines,
    dbaId: config.zenPaymentsDbaId,
    terminalId: config.zenPaymentsTerminalId,
    returnUrl,
    externalId: `zen-${randomUUID()}`,
  });
  const response = await fetch(ZENPAYMENTS_HOSTED_FORM_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.zenPaymentsAccessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json().catch(() => null) as { url?: string; message?: string } | null;
  if (!response.ok || !payload?.url) {
    throw new Error(payload?.message || "ZenPayments could not create a payment form.");
  }

  const paymentUrl = new URL(payload.url);
  if (paymentUrl.protocol !== "https:" || paymentUrl.hostname !== "zendashboard.com") {
    throw new Error("ZenPayments returned an unexpected payment form URL.");
  }
  return { paymentUrl: paymentUrl.toString() };
}
