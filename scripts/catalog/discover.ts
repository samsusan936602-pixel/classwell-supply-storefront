import { mkdir, writeFile } from "node:fs/promises";

import { discoverySources } from "./sources";

type DiscoveryRecord = {
  source: string;
  origin: string;
  checkedAt: string;
  robotsStatusCode: number | null;
  access: {
    robotsStatus: "allowed" | "disallowed" | "unknown";
    permissionStatus: "unclear";
    checkedAt: string;
    evidenceUrl: string;
  };
  fetchEligible: false;
  sitemaps: string[];
  error?: string;
};

async function inspectSource(source: (typeof discoverySources)[number]): Promise<DiscoveryRecord> {
  const checkedAt = new Date().toISOString();
  const robotsUrl = new URL("/robots.txt", source.origin);
  try {
    const response = await fetch(robotsUrl, {
      headers: { "User-Agent": "ClasswellCatalogResearch/0.1 (+rights-review-required)" },
      signal: AbortSignal.timeout(12_000),
    });
    const text = response.ok ? await response.text() : "";
    const disallowAll = /User-agent:\s*\*[\s\S]*?Disallow:\s*\/\s*(?:\r?\n|$)/i.test(text);
    const robotsStatus = response.ok ? (disallowAll ? "disallowed" : "allowed") : "unknown";
    const sitemaps = [...text.matchAll(/^Sitemap:\s*(https?:\/\/\S+)/gim)].map((match) => match[1]);
    return {
      source: source.name,
      origin: source.origin,
      checkedAt,
      robotsStatusCode: response.status,
      access: {
        robotsStatus,
        permissionStatus: "unclear",
        checkedAt,
        evidenceUrl: robotsUrl.toString(),
      },
      fetchEligible: false,
      sitemaps,
    };
  } catch {
    return {
      source: source.name,
      origin: source.origin,
      checkedAt,
      robotsStatusCode: null,
      access: {
        robotsStatus: "unknown",
        permissionStatus: "unclear",
        checkedAt,
        evidenceUrl: robotsUrl.toString(),
      },
      fetchEligible: false,
      sitemaps: [],
      error: "robots-check-failed",
    };
  }
}

const records: DiscoveryRecord[] = [];
for (const source of discoverySources) {
  records.push(await inspectSource(source));
  await new Promise((resolve) => setTimeout(resolve, 800));
}
await mkdir("data/candidates", { recursive: true });
await writeFile("data/candidates/discovery.json", JSON.stringify({
  generatedAt: new Date().toISOString(),
  policy: "Discovery never grants fetch permission or commercial rights. No access-control bypass, CAPTCHA evasion, robots violation, rate-limit evasion, or watermark removal.",
  records,
}, null, 2) + "\n");
console.log(`Wrote ${records.length} access-check records. All remain fetch-ineligible until explicit access approval.`);
