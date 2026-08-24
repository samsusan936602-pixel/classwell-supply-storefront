import { z } from "zod";

const rawRuntimeSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  COMMERCE_MODE: z.enum(["local", "http"]).default("local"),
  COMMERCE_API_URL: z.string().url().optional(),
  LEGAL_ENTITY_NAME: z.string().default("ADRON LAVENO LLC"),
  LEGAL_REPRESENTATIVE_NAME: z.string().default("ADAM RONALD DROPIK"),
  LEGAL_PHYSICAL_ADDRESS: z.string().default("28323 Hillfield Ln 6, Canyon Country, CA 91351, Los Angeles County"),
  SUPPORT_EMAIL: z.string().default("support@adronlaveno.com"),
  SUPPORT_PHONE: z.string().default("+1 (332) 269-7220"),
  RETURNS_WINDOW_DAYS: z.coerce.number().int().min(1).max(365).default(7),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("https://adronlaveno.com"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  ORDER_NOTIFICATION_EMAIL: z.string().email().optional(),
  BREVO_API_KEY: z.string().optional(),
});

export function parseRuntimeConfig(input: Record<string, string | undefined>) {
  const raw = rawRuntimeSchema.parse(input);
  if (raw.COMMERCE_MODE === "http" && !raw.COMMERCE_API_URL) {
    throw new Error("COMMERCE_API_URL is required when COMMERCE_MODE=http");
  }
  return {
    nodeEnv: raw.NODE_ENV,
    commerceMode: raw.COMMERCE_MODE,
    commerceApiUrl: raw.COMMERCE_API_URL,
    legalName: raw.LEGAL_ENTITY_NAME,
    representativeName: raw.LEGAL_REPRESENTATIVE_NAME,
    physicalAddress: raw.LEGAL_PHYSICAL_ADDRESS,
    supportEmail: raw.SUPPORT_EMAIL,
    supportPhone: raw.SUPPORT_PHONE,
    returnsWindowDays: raw.RETURNS_WINDOW_DAYS,
    siteUrl: raw.NEXT_PUBLIC_SITE_URL,
    stripePublishableKey: raw.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    stripeSecretKey: raw.STRIPE_SECRET_KEY,
    stripeWebhookSecret: raw.STRIPE_WEBHOOK_SECRET,
    orderNotificationEmail: raw.ORDER_NOTIFICATION_EMAIL ?? raw.SUPPORT_EMAIL,
    brevoApiKey: raw.BREVO_API_KEY,
  } as const;
}

export type RuntimeConfig = ReturnType<typeof parseRuntimeConfig>;

const productionRuntimeSchema = z.object({
  legalName: z.string().min(1),
  representativeName: z.string().min(1),
  physicalAddress: z.string().min(1),
  supportEmail: z.string().email().refine((value) => !value.endsWith(".example")),
  supportPhone: z.string().min(1),
  returnsWindowDays: z.number().int().min(1).max(365),
  siteUrl: z.string().url(),
});

export function assertProductionRuntimeConfig(config: RuntimeConfig) {
  return productionRuntimeSchema.parse(config);
}

export function isProductionRuntimeReady(config: RuntimeConfig) {
  return productionRuntimeSchema.safeParse(config).success;
}
