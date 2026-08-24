import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import { candidateSchema, sourcePageSchema, type CatalogCandidate } from "../../src/catalog/candidate-schema";
import { normalizeCandidate, prepareCandidateExport } from "../../src/catalog/publish-candidates";
import { writeCandidateExportArtifactsAtomically } from "../../src/catalog/publication-writer";

function collectProductJson(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(collectProductJson);
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  const graph = Array.isArray(record["@graph"]) ? collectProductJson(record["@graph"]) : [];
  const types = Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]];
  return types.includes("Product") ? [record, ...graph] : graph;
}

function candidateId(sourceUrl: string, discriminator: string) {
  return `candidate-${createHash("sha256").update(`${sourceUrl}:${discriminator}`).digest("hex").slice(0, 16)}`;
}

function failureCandidate(input: {
  id: string;
  page: ReturnType<typeof sourcePageSchema.parse>;
  stage: "access-check" | "fetch" | "parse";
  fetch: CatalogCandidate["fetch"];
  parseStatus: CatalogCandidate["parseStatus"];
  fetchedAt?: string;
}): CatalogCandidate {
  return candidateSchema.parse({
    id: input.id,
    sourceUrl: input.page.url,
    source: input.page.source,
    discoveredAt: input.page.discoveredAt,
    fetchedAt: input.fetchedAt,
    stage: input.stage,
    access: input.page.access,
    fetch: input.fetch,
    parseStatus: input.parseStatus,
    productAudience: "unknown",
    rights: { status: "unverified" },
    media: [],
    humanReview: { status: "pending" },
  });
}

const manifestPath = process.argv[2] ?? "data/candidates/pages.json";
let input: unknown;
try {
  input = JSON.parse(await readFile(manifestPath, "utf8"));
} catch {
  console.error(`Create ${manifestPath} from access-reviewed public URLs. See data/candidates/pages.example.json.`);
  process.exit(1);
}

const parsedPages = sourcePageSchema.array().safeParse(input);
if (!parsedPages.success) {
  console.error("Candidate page manifest is invalid:\n" + parsedPages.error.issues
    .map((issue) => `- ${issue.path.join(".") || "manifest"}: ${issue.message}`)
    .join("\n"));
  process.exit(1);
}

const candidates: CatalogCandidate[] = [];
for (const page of parsedPages.data) {
  if (page.access.robotsStatus !== "allowed" || page.access.permissionStatus !== "approved") {
    candidates.push(failureCandidate({
      id: candidateId(page.url, "access-blocked"),
      page,
      stage: "access-check",
      fetch: { status: "not-attempted", failureReason: "access-not-approved" },
      parseStatus: "not-attempted",
    }));
    continue;
  }

  let response: Response;
  const fetchedAt = new Date().toISOString();
  try {
    response = await fetch(page.url, {
      headers: { "User-Agent": "ClasswellCatalogResearch/0.1 (+rights-review-required)" },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    candidates.push(failureCandidate({
      id: candidateId(page.url, "fetch-failed"),
      page,
      stage: "fetch",
      fetchedAt,
      fetch: { status: "failed", failureReason: "network-or-timeout" },
      parseStatus: "not-attempted",
    }));
    continue;
  }

  if (!response.ok) {
    candidates.push(failureCandidate({
      id: candidateId(page.url, `http-${response.status}`),
      page,
      stage: "fetch",
      fetchedAt,
      fetch: { status: "failed", httpStatus: response.status, failureReason: "http-error" },
      parseStatus: "not-attempted",
    }));
    continue;
  }

  const html = await response.text();
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const products = blocks.flatMap((block) => {
    try {
      return collectProductJson(JSON.parse(block[1]));
    } catch {
      return [];
    }
  });

  if (!products.length) {
    candidates.push(failureCandidate({
      id: candidateId(page.url, "parse-failed"),
      page,
      stage: "parse",
      fetchedAt,
      fetch: { status: "succeeded", httpStatus: response.status },
      parseStatus: "failed",
    }));
    continue;
  }

  candidates.push(...products.map((product, index) => normalizeCandidate({
    id: candidateId(page.url, String(index)),
    sourceUrl: page.url,
    source: page.source,
    discoveredAt: page.discoveredAt,
    fetchedAt,
    access: page.access,
    fetch: { status: "succeeded", httpStatus: response.status },
    rawFacts: product,
  })));
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

const candidateExport = prepareCandidateExport(candidates);
await writeCandidateExportArtifactsAtomically({ directory: "data/candidates", ...candidateExport });
console.log([
  `Candidate export: ${candidateExport.report.candidateCount} records`,
  `${candidateExport.report.uniqueCount} unique`,
  `${candidateExport.report.duplicateCount} duplicates`,
  `${candidateExport.report.imageAuditFailureCount} image-audit failures`,
  `${candidateExport.report.productAuditFailureCount} product-audit failures`,
  "All records remain private until human review and publication evaluation.",
].join("; "));
