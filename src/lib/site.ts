import { isProductionRuntimeReady, parseRuntimeConfig } from "@/config/runtime";

const runtime = parseRuntimeConfig(process.env);

export const siteConfig = {
  name: "ADRON LAVENO",
  shortName: "ADRON LAVENO",
  tagline: "Classroom organization for teachers",
  domain: "adronlaveno.com",
  supportEmail: runtime.supportEmail,
  demoEmail: runtime.supportEmail,
  legalName: runtime.legalName,
  representativeName: runtime.representativeName,
  physicalAddress: runtime.physicalAddress,
  supportPhone: runtime.supportPhone,
  returnsWindowDays: runtime.returnsWindowDays,
  launchReady: isProductionRuntimeReady(runtime),
} as const;
