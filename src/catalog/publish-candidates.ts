import { candidateSchema, type CatalogCandidate, type RightsEvidence } from "@/catalog/candidate-schema";

const publishableRights = new Set<RightsEvidence["status"]>([
  "licensed",
  "supplier-authorized",
  "open-license",
  "original-generated",
]);

// Publication never accepts invented supplier data: SKU, price, and
// specifications must trace back to an observed source value.
const derivedBlockedFields = ["sku", "price", "specifications"] as const;
const rawFactAliases: Record<string, readonly string[]> = {
  title: ["title", "name"],
  sku: ["sku"],
  price: ["price", "offers"],
  specifications: ["specifications", "additionalProperty"],
};

function provenanceReasons(candidate: CatalogCandidate): string[] {
  const provenance = candidate.provenance;
  if (!provenance) return [];
  const reasons: string[] = [];
  if (Object.values(provenance).includes("generated")) {
    reasons.push("Required supplier facts cannot be generated");
  }
  if (derivedBlockedFields.some((field) => provenance[field] === "derived")) {
    reasons.push("Derived SKU, price, or specification values are not publishable");
  }
  const normalizedFields = (Object.keys(provenance) as Array<keyof typeof provenance>)
    .filter((field) => provenance[field] === "normalized");
  const rawFacts = candidate.rawFacts;
  const retainsObserved = (field: string) =>
    Boolean(rawFacts && (rawFactAliases[field] ?? [field]).some((alias) => rawFacts[alias] !== undefined));
  if (normalizedFields.some((field) => !retainsObserved(field))) {
    reasons.push("Normalized fields must retain their observed raw facts");
  }
  return reasons;
}

type PrivateCandidateInput = {
  id: string;
  sourceUrl: string;
  source: string;
  fetchedAt: string;
  rawFacts: Record<string, unknown>;
};

type NormalizeCandidateInput = {
  id: string;
  sourceUrl: string;
  source: string;
  discoveredAt: string;
  fetchedAt: string;
  access: CatalogCandidate["access"];
  fetch: CatalogCandidate["fetch"];
  rawFacts: Record<string, unknown>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function firstString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function rightsEvidenceIsComplete(rights: RightsEvidence) {
  return Boolean(rights.evidenceUrl && rights.reviewedBy && rights.reviewedAt);
}

function normalizeImages(value: unknown): CatalogCandidate["media"] {
  const items = Array.isArray(value) ? value : value === undefined ? [] : [value];
  return items.flatMap((item) => {
    if (typeof item === "string") {
      return [{ url: item, altText: "", rights: { status: "unverified" as const } }];
    }
    if (!isRecord(item)) return [];
    const url = firstString(item.url) ?? firstString(item.contentUrl);
    if (!url) return [];
    return [{
      url,
      altText: firstString(item.altText) ?? firstString(item.caption) ?? "",
      width: parseNumber(item.width),
      height: parseNumber(item.height),
      rights: { status: "unverified" as const },
    }];
  });
}

export function recordPrivateCandidate(input: PrivateCandidateInput) {
  return {
    ...input,
    rightsStatus: "unverified" as const,
    publishable: false as const,
  };
}

export function normalizeCandidate(input: NormalizeCandidateInput): CatalogCandidate {
  const offers = isRecord(input.rawFacts.offers)
    ? input.rawFacts.offers
    : Array.isArray(input.rawFacts.offers) && isRecord(input.rawFacts.offers[0])
      ? input.rawFacts.offers[0]
      : {};

  return candidateSchema.parse({
    id: input.id,
    sourceUrl: input.sourceUrl,
    source: input.source,
    discoveredAt: input.discoveredAt,
    fetchedAt: input.fetchedAt,
    stage: "normalize",
    access: input.access,
    fetch: input.fetch,
    parseStatus: "succeeded",
    title: firstString(input.rawFacts.name),
    sku: firstString(input.rawFacts.sku),
    price: parseNumber(offers.price),
    currency: firstString(offers.priceCurrency),
    productAudience: "unknown",
    rights: { status: "unverified" },
    media: normalizeImages(input.rawFacts.image),
    humanReview: { status: "pending" },
    rawFacts: input.rawFacts,
  });
}

export function deduplicateCandidates(inputs: unknown[]) {
  const seen = new Map<string, string>();
  const records: CatalogCandidate[] = [];
  let duplicateCount = 0;

  inputs.forEach((input) => {
    const candidate = candidateSchema.parse(input);
    const key = candidate.sku
      ? `sku:${candidate.sku.trim().toLowerCase()}`
      : `source-title:${candidate.sourceUrl}:${candidate.title?.trim().toLowerCase() ?? ""}`;
    const duplicateOf = seen.get(key);
    if (duplicateOf) duplicateCount += 1;
    else seen.set(key, candidate.id);
    records.push({
      ...candidate,
      stage: "deduplicate",
      ...(duplicateOf ? { duplicateOf } : {}),
    });
  });

  return { records, uniqueCount: records.length - duplicateCount, duplicateCount };
}

export function auditCandidateImages(input: unknown): CatalogCandidate {
  const candidate = candidateSchema.parse(input);
  const imageReasons: string[] = [];
  if (candidate.media.length < 3) imageReasons.push("At least three publishable images are required");
  if (candidate.media.some((item) => !publishableRights.has(item.rights.status))) imageReasons.push("Media rights are not publishable");
  if (candidate.media.some((item) => publishableRights.has(item.rights.status) && !rightsEvidenceIsComplete(item.rights))) {
    imageReasons.push("Media rights evidence is incomplete");
  }
  if (candidate.media.some((item) => !item.width || !item.height || item.width < 1200 || item.height < 1200)) {
    imageReasons.push("Image dimensions are below 1200x1200");
  }
  if (candidate.media.some((item) => !item.altText.trim())) imageReasons.push("Image alt text is incomplete");
  return {
    ...candidate,
    stage: "image-audit",
    audits: {
      imageReasons,
      productReasons: candidate.audits?.productReasons ?? [],
    },
  };
}

export function auditCandidateProduct(input: unknown): CatalogCandidate {
  const candidate = candidateSchema.parse(input);
  const productReasons: string[] = [];
  if (candidate.duplicateOf) productReasons.push("Candidate duplicates another record");
  if (!candidate.title || !candidate.sku || !candidate.category || candidate.price === undefined || !candidate.currency) {
    productReasons.push("Required normalized product fields are incomplete");
  }
  if (candidate.productAudience !== "adult-educator") productReasons.push("Product audience is not adult-educator");
  if (!publishableRights.has(candidate.rights.status)) productReasons.push("Candidate rights are not publishable");
  else if (!rightsEvidenceIsComplete(candidate.rights)) productReasons.push("Candidate rights evidence is incomplete");
  if (candidate.price === undefined || candidate.price < 9.99 || candidate.price > 79.99) productReasons.push("Price outside launch range");
  if (candidate.currency !== "USD") productReasons.push("Currency is not USD");
  return {
    ...candidate,
    stage: "product-audit",
    audits: {
      imageReasons: candidate.audits?.imageReasons ?? [],
      productReasons,
    },
  };
}

export function prepareCandidateExport(inputs: unknown[], generatedAt = new Date().toISOString()) {
  const deduplicated = deduplicateCandidates(inputs);
  const records = deduplicated.records.map((candidate) => ({
    ...auditCandidateProduct(auditCandidateImages(candidate)),
    stage: "candidate-export" as const,
  }));
  return {
    records,
    report: {
      generatedAt,
      candidateCount: records.length,
      uniqueCount: deduplicated.uniqueCount,
      duplicateCount: deduplicated.duplicateCount,
      imageAuditFailureCount: records.filter((record) => (record.audits?.imageReasons.length ?? 0) > 0).length,
      productAuditFailureCount: records.filter((record) => (record.audits?.productReasons.length ?? 0) > 0).length,
    },
  };
}

export function evaluateCandidate(input: unknown): { ok: boolean; reasons: string[]; candidate?: CatalogCandidate } {
  const parsed = candidateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      reasons: parsed.error.issues.map((issue) => `Invalid candidate field ${issue.path.join(".") || "record"}: ${issue.message}`),
    };
  }

  const candidate = parsed.data;
  const reasons: string[] = [];
  reasons.push(...provenanceReasons(candidate));
  if (candidate.access.robotsStatus !== "allowed") reasons.push("Robots access is not allowed");
  if (candidate.access.permissionStatus !== "approved") reasons.push("Source permission is not approved");
  if (candidate.fetch.status !== "succeeded") reasons.push("Fetch did not succeed");
  if (candidate.parseStatus !== "succeeded") reasons.push("Product facts could not be parsed");
  if (candidate.duplicateOf) reasons.push("Candidate duplicates another record");
  if (!candidate.title || !candidate.sku || !candidate.category || candidate.price === undefined || !candidate.currency) {
    reasons.push("Required normalized product fields are incomplete");
  }
  if (candidate.productAudience !== "adult-educator") reasons.push("Product audience is not adult-educator");
  if (!publishableRights.has(candidate.rights.status)) reasons.push("Candidate rights are not publishable");
  else if (!rightsEvidenceIsComplete(candidate.rights)) reasons.push("Candidate rights evidence is incomplete");
  if (candidate.media.length < 3) reasons.push("At least three publishable images are required");
  if (candidate.media.some((item) => !publishableRights.has(item.rights.status))) reasons.push("Media rights are not publishable");
  if (candidate.media.some((item) => publishableRights.has(item.rights.status) && !rightsEvidenceIsComplete(item.rights))) {
    reasons.push("Media rights evidence is incomplete");
  }
  if (candidate.media.some((item) => !item.width || !item.height || item.width < 1200 || item.height < 1200)) {
    reasons.push("Image dimensions are below 1200x1200");
  }
  if (candidate.media.some((item) => !item.altText.trim())) reasons.push("Image alt text is incomplete");
  if (candidate.price === undefined || candidate.price < 9.99 || candidate.price > 79.99) reasons.push("Price outside launch range");
  if (candidate.currency !== "USD") reasons.push("Currency is not USD");
  if (candidate.humanReview.status !== "approved" || !candidate.humanReview.reviewedBy || !candidate.humanReview.reviewedAt) {
    reasons.push("Human review is not approved");
  }
  return { ok: reasons.length === 0, reasons, candidate };
}

export function partitionCandidates(inputs: unknown[]) {
  const publishable: CatalogCandidate[] = [];
  const rejected: Array<{ id: string; reasons: string[] }> = [];

  inputs.forEach((input, index) => {
    const result = evaluateCandidate(input);
    if (result.ok && result.candidate) {
      publishable.push({ ...result.candidate, stage: "publish" });
      return;
    }

    const id = result.candidate?.id
      ?? (isRecord(input) && typeof input.id === "string" ? input.id : `unknown-${index + 1}`);
    rejected.push({ id, reasons: [...new Set(result.reasons)] });
  });

  return { publishable, rejected };
}

export function buildPublicationReport(inputs: unknown[], generatedAt = new Date().toISOString()) {
  const { publishable, rejected } = partitionCandidates(inputs);
  const counts = new Map<string, number>();
  rejected.forEach((record) => record.reasons.forEach((reason) => counts.set(reason, (counts.get(reason) ?? 0) + 1)));
  const rejectionSummary = [...counts.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((left, right) => right.count - left.count || left.reason.localeCompare(right.reason));

  return {
    generatedAt,
    candidateCount: inputs.length,
    acceptedCount: publishable.length,
    rejectedCount: rejected.length,
    acceptedIds: publishable.map((candidate) => candidate.id),
    rejected,
    rejectionSummary,
  };
}
