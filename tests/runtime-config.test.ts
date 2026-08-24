import { describe, expect, it } from "vitest";

import { assertProductionRuntimeConfig, parseRuntimeConfig } from "@/config/runtime";

describe("runtime configuration", () => {
  it("accepts a complete production configuration", () => {
    const config = parseRuntimeConfig({
      NODE_ENV: "production",
      COMMERCE_MODE: "local",
      LEGAL_ENTITY_NAME: "ADRON LAVENO LLC",
      LEGAL_REPRESENTATIVE_NAME: "ADAM RONALD DROPIK",
      LEGAL_PHYSICAL_ADDRESS: "28323 Hillfield Ln 6, Canyon Country, CA 91351, Los Angeles County",
      SUPPORT_EMAIL: "support@adronlaveno.com",
      SUPPORT_PHONE: "+1 (332) 269-7220",
      RETURNS_WINDOW_DAYS: "7",
      NEXT_PUBLIC_SITE_URL: "https://adronlaveno.com",
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_test",
      STRIPE_SECRET_KEY: "sk_live_test",
      ORDER_NOTIFICATION_EMAIL: "support@adronlaveno.com",
    });

    expect(config.returnsWindowDays).toBe(7);
    expect(config.commerceMode).toBe("local");
    expect(config.representativeName).toBe("ADAM RONALD DROPIK");
    expect(config.supportPhone).toBe("+1 (332) 269-7220");
    expect(config.siteUrl).toBe("https://adronlaveno.com");
    expect(config.stripePublishableKey).toBe("pk_live_test");
    expect(config.orderNotificationEmail).toBe("support@adronlaveno.com");
  });

  it("rejects invalid contact data at the release gate without blocking an environment-neutral build", () => {
    const config = parseRuntimeConfig({
      NODE_ENV: "production",
      COMMERCE_MODE: "local",
      LEGAL_ENTITY_NAME: "",
      LEGAL_PHYSICAL_ADDRESS: "",
      SUPPORT_EMAIL: "hello@example.invalid",
      SUPPORT_PHONE: "",
      RETURNS_WINDOW_DAYS: "7",
    });
    expect(() => assertProductionRuntimeConfig(config)).toThrow();
  });

  it("rejects an invalid returns window during parsing", () => {
    expect(() => parseRuntimeConfig({ RETURNS_WINDOW_DAYS: "0" })).toThrow();
  });
});
