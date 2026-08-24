import { evaluateLaunchReadiness } from "@/compliance/publish-gate";
import { siteConfig } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const result = evaluateLaunchReadiness({
    legalName: siteConfig.legalName,
    physicalAddress: siteConfig.physicalAddress,
    supportEmail: siteConfig.supportEmail,
    supportPhone: siteConfig.supportPhone,
    returnsWindowDays: siteConfig.returnsWindowDays,
  });
  return Response.json(
    { ready: result.ok, checks: { legalConfiguration: result.ok } },
    { status: result.ok ? 200 : 503, headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
