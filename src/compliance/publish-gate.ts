import type { Product } from "@/commerce/types";

const publishableRights = new Set(["licensed", "supplier-authorized", "open-license", "original-generated"]);

export function evaluateProductForPublish(product: Product) {
  const reasons: string[] = [];
  if (product.productAudience !== "adult-educator") reasons.push("Product audience must be adult educators");
  if (/child|toy/i.test(product.complianceClassification)) reasons.push("Children's products require a separate compliance review");
  if (product.media.length < 3) reasons.push("At least three publishable images are required");
  if (product.media.some((media) => !publishableRights.has(media.rightsStatus))) reasons.push("Unverified media rights");
  if (product.variants.some((variant) => variant.price < 9.99 || variant.price > 79.99)) reasons.push("Price outside launch range");
  return { ok: reasons.length === 0, reasons };
}

export function evaluateLaunchReadiness(config: {
  legalName: string;
  physicalAddress: string;
  supportEmail: string;
  supportPhone: string;
  returnsWindowDays: number;
}) {
  const reasons: string[] = [];
  if (!config.legalName.trim()) reasons.push("Missing legal company name");
  if (!config.physicalAddress.trim()) reasons.push("Missing physical business address");
  if (!config.supportPhone.trim()) reasons.push("Missing support phone");
  if (!config.supportEmail.trim() || config.supportEmail.endsWith(".example")) reasons.push("Missing production support email");
  if (config.returnsWindowDays < 1) reasons.push("Returns window must be configured");
  return { ok: reasons.length === 0, reasons };
}
