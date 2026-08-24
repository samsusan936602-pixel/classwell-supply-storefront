import { mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { candidatePipelineStages, sourcePageSchema } from "@/catalog/candidate-schema";
import {
  auditCandidateImages,
  auditCandidateProduct,
  buildPublicationReport,
  deduplicateCandidates,
  evaluateCandidate,
  normalizeCandidate,
  prepareCandidateExport,
} from "@/catalog/publish-candidates";
import {
  writeCandidateExportArtifactsAtomically,
  writePublicationArtifactsAtomically,
} from "@/catalog/publication-writer";

const reviewedRights = {
  status: "supplier-authorized" as const,
  evidenceUrl: "https://supplier.example/feed-terms",
  reviewedBy: "catalog-owner@example.com",
  reviewedAt: "2026-07-15T01:00:00.000Z",
};

const approved = {
  id: "candidate-1",
  sourceUrl: "https://supplier.example/products/planner",
  source: "Approved supplier feed",
  discoveredAt: "2026-07-15T00:00:00.000Z",
  fetchedAt: "2026-07-15T00:05:00.000Z",
  stage: "human-review" as const,
  access: {
    robotsStatus: "allowed" as const,
    permissionStatus: "approved" as const,
    checkedAt: "2026-07-15T00:01:00.000Z",
    evidenceUrl: "https://supplier.example/robots.txt",
  },
  fetch: { status: "succeeded" as const, httpStatus: 200 },
  parseStatus: "succeeded" as const,
  title: "Teacher Weekly Planner",
  sku: "SUP-PLN-001",
  category: "teacher-planners" as const,
  price: 24.99,
  currency: "USD" as const,
  productAudience: "adult-educator" as const,
  rights: reviewedRights,
  media: [1, 2, 3].map((index) => ({
    url: `https://cdn.supplier.example/planner-${index}.jpg`,
    altText: `Teacher Weekly Planner view ${index}`,
    width: 1600,
    height: 1600,
    rights: reviewedRights,
  })),
  humanReview: {
    status: "approved" as const,
    reviewedBy: "catalog-owner@example.com",
    reviewedAt: "2026-07-15T02:00:00.000Z",
  },
};

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("catalog publication pipeline", () => {
  it("preserves every discovery-to-publication boundary", () => {
    expect(candidatePipelineStages).toEqual([
      "discover",
      "access-check",
      "fetch",
      "parse",
      "normalize",
      "deduplicate",
      "image-audit",
      "product-audit",
      "candidate-export",
      "human-review",
      "publish",
    ]);
  });

  it("accepts only a fully reviewed adult-educator candidate", () => {
    expect(evaluateCandidate(approved)).toMatchObject({ ok: true, reasons: [] });
  });

  it("requires access-check evidence before a page can enter fetch", () => {
    expect(sourcePageSchema.safeParse({
      url: approved.sourceUrl,
      source: approved.source,
    }).success).toBe(false);
    expect(sourcePageSchema.safeParse({
      url: approved.sourceUrl,
      source: approved.source,
      discoveredAt: approved.discoveredAt,
      access: approved.access,
    }).success).toBe(true);
  });

  it.each([
    ["robots denial", { access: { ...approved.access, robotsStatus: "disallowed" } }, "Robots access is not allowed"],
    ["unclear permission", { access: { ...approved.access, permissionStatus: "unclear" } }, "Source permission is not approved"],
    ["fetch failure", { fetch: { status: "failed", httpStatus: 503 } }, "Fetch did not succeed"],
    ["parse failure", { parseStatus: "failed" }, "Product facts could not be parsed"],
    ["duplicate record", { duplicateOf: "candidate-original" }, "Candidate duplicates another record"],
    ["unverified product rights", { rights: { status: "unverified" } }, "Candidate rights are not publishable"],
    ["unclear audience", { productAudience: "unknown" }, "Product audience is not adult-educator"],
    ["too few images", { media: approved.media.slice(0, 2) }, "At least three publishable images are required"],
    ["unverified media rights", { media: approved.media.map((item, index) => index === 0 ? { ...item, rights: { status: "unverified" } } : item) }, "Media rights are not publishable"],
    ["undersized image", { media: approved.media.map((item, index) => index === 0 ? { ...item, width: 800 } : item) }, "Image dimensions are below 1200x1200"],
    ["price below range", { price: 8.99 }, "Price outside launch range"],
    ["pending human review", { humanReview: { status: "pending" } }, "Human review is not approved"],
  ])("rejects %s", (_label, override, reason) => {
    const candidate = { ...approved, ...override };
    const result = evaluateCandidate(candidate);
    expect(result.ok).toBe(false);
    expect(result.reasons).toContain(reason);
  });

  it("normalizes public facts without granting audience or commercial rights", () => {
    const record = normalizeCandidate({
      id: "observation-1",
      sourceUrl: approved.sourceUrl,
      source: "public-json-ld",
      discoveredAt: approved.discoveredAt,
      fetchedAt: approved.fetchedAt,
      access: approved.access,
      fetch: approved.fetch,
      rawFacts: {
        name: approved.title,
        sku: approved.sku,
        offers: { price: "24.99", priceCurrency: "USD" },
        image: approved.media.map((item) => ({ url: item.url, width: item.width, height: item.height })),
      },
    });

    expect(record).toMatchObject({
      stage: "normalize",
      title: approved.title,
      sku: approved.sku,
      price: 24.99,
      currency: "USD",
      productAudience: "unknown",
      rights: { status: "unverified" },
      humanReview: { status: "pending" },
    });
    expect(record.media.every((item) => item.rights.status === "unverified")).toBe(true);
  });

  it("marks duplicate SKUs before audit and publication", () => {
    const duplicate = { ...approved, id: "candidate-2" };
    const result = deduplicateCandidates([approved, duplicate]);

    expect(result.uniqueCount).toBe(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.records[1]).toMatchObject({ duplicateOf: "candidate-1", stage: "deduplicate" });
  });

  it("keeps image and product audits as explicit stages", () => {
    const imageAudited = auditCandidateImages(approved);
    const productAudited = auditCandidateProduct(imageAudited);

    expect(imageAudited).toMatchObject({ stage: "image-audit", audits: { imageReasons: [] } });
    expect(productAudited).toMatchObject({ stage: "product-audit", audits: { productReasons: [] } });
  });

  it("exports private candidates with deduplication and audit statistics", () => {
    const normalized = normalizeCandidate({
      id: "observation-1",
      sourceUrl: approved.sourceUrl,
      source: approved.source,
      discoveredAt: approved.discoveredAt,
      fetchedAt: approved.fetchedAt,
      access: approved.access,
      fetch: approved.fetch,
      rawFacts: { name: approved.title, sku: approved.sku, offers: { price: "24.99", priceCurrency: "USD" } },
    });
    const result = prepareCandidateExport([normalized, { ...normalized, id: "observation-2" }]);

    expect(result.records).toHaveLength(2);
    expect(result.records.every((record) => record.stage === "candidate-export")).toBe(true);
    expect(result.report).toMatchObject({
      candidateCount: 2,
      uniqueCount: 1,
      duplicateCount: 1,
      imageAuditFailureCount: 2,
      productAuditFailureCount: 2,
    });
  });

  it("builds an auditable publication report with rejection summaries", () => {
    const report = buildPublicationReport([
      approved,
      { ...approved, id: "candidate-2", rights: { status: "unverified" } },
      { ...approved, id: "candidate-3", access: { ...approved.access, robotsStatus: "disallowed" } },
    ], "2026-07-15T03:00:00.000Z");

    expect(report).toMatchObject({
      generatedAt: "2026-07-15T03:00:00.000Z",
      candidateCount: 3,
      acceptedCount: 1,
      rejectedCount: 2,
      acceptedIds: ["candidate-1"],
    });
    expect(report.rejectionSummary).toEqual(expect.arrayContaining([
      { reason: "Candidate rights are not publishable", count: 1 },
      { reason: "Robots access is not allowed", count: 1 },
    ]));
  });

  it("writes manifest and report atomically without leaving temporary files", async () => {
    const directory = await mkdtemp(join(tmpdir(), "classwell-catalog-"));
    temporaryDirectories.push(directory);
    const report = buildPublicationReport([approved], "2026-07-15T03:00:00.000Z");

    await writePublicationArtifactsAtomically({ directory, publishable: [approved], report });

    const manifest = JSON.parse(await readFile(join(directory, "publishable.json"), "utf8"));
    const storedReport = JSON.parse(await readFile(join(directory, "publication-report.json"), "utf8"));
    expect(manifest.records).toHaveLength(1);
    expect(storedReport).toMatchObject({ candidateCount: 1, acceptedCount: 1, rejectedCount: 0 });
    expect((await readdir(directory)).some((name) => name.endsWith(".tmp"))).toBe(false);
  });

  it("writes candidate export and its audit report as an atomic pair", async () => {
    const directory = await mkdtemp(join(tmpdir(), "classwell-catalog-"));
    temporaryDirectories.push(directory);
    const candidateExport = prepareCandidateExport([approved], "2026-07-15T03:00:00.000Z");

    await writeCandidateExportArtifactsAtomically({ directory, ...candidateExport });

    const records = JSON.parse(await readFile(join(directory, "candidate-export.json"), "utf8"));
    const report = JSON.parse(await readFile(join(directory, "candidate-export-report.json"), "utf8"));
    expect(records.records).toHaveLength(1);
    expect(report).toMatchObject({ candidateCount: 1, uniqueCount: 1, duplicateCount: 0 });
    expect((await readdir(directory)).some((name) => name.endsWith(".tmp"))).toBe(false);
  });

  it("preserves previous artifacts when serialization fails", async () => {
    const directory = await mkdtemp(join(tmpdir(), "classwell-catalog-"));
    temporaryDirectories.push(directory);
    await writeFile(join(directory, "publishable.json"), "previous-manifest\n");
    await writeFile(join(directory, "publication-report.json"), "previous-report\n");

    await expect(writePublicationArtifactsAtomically({
      directory,
      publishable: [{ invalid: BigInt(1) }],
      report: { invalid: BigInt(1) },
    })).rejects.toThrow();

    expect(await readFile(join(directory, "publishable.json"), "utf8")).toBe("previous-manifest\n");
    expect(await readFile(join(directory, "publication-report.json"), "utf8")).toBe("previous-report\n");
    expect((await readdir(directory)).some((name) => name.endsWith(".tmp"))).toBe(false);
  });

  it("restores both previous artifacts when the second backup rename fails", async () => {
    const directory = await mkdtemp(join(tmpdir(), "classwell-catalog-"));
    temporaryDirectories.push(directory);
    await writeFile(join(directory, "publishable.json"), "previous-manifest\n");
    await writeFile(join(directory, "publication-report.json"), "previous-report\n");
    let renameCount = 0;

    await expect(writePublicationArtifactsAtomically({
      directory,
      publishable: [approved],
      report: buildPublicationReport([approved]),
    }, {
      rename: async (oldPath, newPath) => {
        renameCount += 1;
        if (renameCount === 2) throw new Error("simulated second backup failure");
        await rename(oldPath, newPath);
      },
    })).rejects.toThrow("simulated second backup failure");

    expect(await readFile(join(directory, "publishable.json"), "utf8")).toBe("previous-manifest\n");
    expect(await readFile(join(directory, "publication-report.json"), "utf8")).toBe("previous-report\n");
    expect((await readdir(directory)).some((name) => name.endsWith(".tmp") || name.endsWith(".bak"))).toBe(false);
  });
});

describe("field-level provenance publication gate", () => {
  const observedProvenance = {
    title: "observed" as const,
    sku: "observed" as const,
    price: "observed" as const,
    specifications: "observed" as const,
  };
  const observedRawFacts = {
    name: "Teacher Weekly Planner",
    sku: "SUP-PLN-001",
    offers: { price: "24.99", priceCurrency: "USD" },
    additionalProperty: [{ name: "Dimensions", value: "12 x 9 in" }],
  };

  it("accepts fully observed provenance alongside retained raw facts", () => {
    const result = evaluateCandidate({
      ...approved,
      provenance: observedProvenance,
      rawFacts: observedRawFacts,
    });

    expect(result).toMatchObject({ ok: true, reasons: [] });
  });

  it("rejects generated values for required supplier facts", () => {
    const result = evaluateCandidate({
      ...approved,
      provenance: { ...observedProvenance, sku: "generated" },
      rawFacts: observedRawFacts,
    });

    expect(result.ok).toBe(false);
    expect(result.reasons).toContain("Required supplier facts cannot be generated");
  });

  it.each([
    ["generated title", { title: "generated" as const }],
    ["generated price", { price: "generated" as const }],
    ["generated specifications", { specifications: "generated" as const }],
  ])("rejects %s even when everything else is approved", (_label, override) => {
    const result = evaluateCandidate({
      ...approved,
      provenance: { ...observedProvenance, ...override },
      rawFacts: observedRawFacts,
    });

    expect(result.ok).toBe(false);
    expect(result.reasons).toContain("Required supplier facts cannot be generated");
  });

  it.each([
    ["derived SKU", { sku: "derived" as const }],
    ["derived price", { price: "derived" as const }],
    ["derived specifications", { specifications: "derived" as const }],
  ])("rejects %s values", (_label, override) => {
    const result = evaluateCandidate({
      ...approved,
      provenance: { ...observedProvenance, ...override },
      rawFacts: observedRawFacts,
    });

    expect(result.ok).toBe(false);
    expect(result.reasons).toContain("Derived SKU, price, or specification values are not publishable");
  });

  it("permits normalized formatting only when observed raw facts are retained", () => {
    const withoutRawFacts = evaluateCandidate({
      ...approved,
      provenance: { ...observedProvenance, sku: "normalized" },
    });
    expect(withoutRawFacts.ok).toBe(false);
    expect(withoutRawFacts.reasons).toContain("Normalized fields must retain their observed raw facts");

    const withRawFacts = evaluateCandidate({
      ...approved,
      provenance: { ...observedProvenance, sku: "normalized" },
      rawFacts: observedRawFacts,
    });
    expect(withRawFacts).toMatchObject({ ok: true, reasons: [] });
  });

  it("rejects provenance values outside the closed vocabulary", () => {
    const result = evaluateCandidate({
      ...approved,
      provenance: { ...observedProvenance, sku: "invented" },
      rawFacts: observedRawFacts,
    });

    expect(result.ok).toBe(false);
  });
});
