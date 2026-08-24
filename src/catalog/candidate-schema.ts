import { z } from "zod";

export const candidatePipelineStages = [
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
] as const;

export const candidatePipelineStage = z.enum(candidatePipelineStages);

export const candidateRightsStatus = z.enum([
  "licensed",
  "supplier-authorized",
  "open-license",
  "original-generated",
  "unverified",
]);

export const rightsEvidenceSchema = z.object({
  status: candidateRightsStatus,
  evidenceUrl: z.string().url().optional(),
  reviewedBy: z.string().email().optional(),
  reviewedAt: z.string().datetime().optional(),
});

export const accessCheckSchema = z.object({
  robotsStatus: z.enum(["allowed", "disallowed", "unknown"]),
  permissionStatus: z.enum(["approved", "denied", "unclear"]),
  checkedAt: z.string().datetime(),
  evidenceUrl: z.string().url(),
});

export const sourcePageSchema = z.object({
  url: z.string().url(),
  source: z.string().min(1),
  discoveredAt: z.string().datetime(),
  access: accessCheckSchema,
});

export const fetchResultSchema = z.object({
  status: z.enum(["succeeded", "failed", "not-attempted"]),
  httpStatus: z.number().int().min(100).max(599).optional(),
  failureReason: z.string().min(1).optional(),
});

export const candidateMediaSchema = z.object({
  url: z.string().url(),
  altText: z.string(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  rights: rightsEvidenceSchema,
});

export const candidateCategory = z.enum([
  "teacher-planners",
  "classroom-labels",
  "dry-erase-tools",
  "classroom-organization",
  "bulletin-board-kits",
]);

export const fieldProvenance = z.enum(["observed", "normalized", "derived", "generated"]);

export const candidateProvenanceSchema = z.object({
  title: fieldProvenance,
  sku: fieldProvenance,
  price: fieldProvenance,
  specifications: fieldProvenance,
});

export const candidateSchema = z.object({
  id: z.string().min(1),
  sourceUrl: z.string().url(),
  source: z.string().min(1),
  discoveredAt: z.string().datetime(),
  fetchedAt: z.string().datetime().optional(),
  stage: candidatePipelineStage,
  access: accessCheckSchema,
  fetch: fetchResultSchema,
  parseStatus: z.enum(["succeeded", "failed", "not-attempted"]),
  title: z.string().min(1).optional(),
  sku: z.string().min(1).optional(),
  category: candidateCategory.optional(),
  price: z.number().finite().optional(),
  currency: z.string().min(1).optional(),
  productAudience: z.enum(["adult-educator", "unknown", "child-directed"]),
  rights: rightsEvidenceSchema,
  media: z.array(candidateMediaSchema),
  duplicateOf: z.string().min(1).optional(),
  humanReview: z.object({
    status: z.enum(["pending", "approved", "rejected"]),
    reviewedBy: z.string().email().optional(),
    reviewedAt: z.string().datetime().optional(),
  }),
  audits: z.object({
    imageReasons: z.array(z.string()),
    productReasons: z.array(z.string()),
  }).optional(),
  provenance: candidateProvenanceSchema.optional(),
  rawFacts: z.record(z.string(), z.unknown()).optional(),
});

export type FieldProvenance = z.infer<typeof fieldProvenance>;
export type CandidateProvenance = z.infer<typeof candidateProvenanceSchema>;

export type RightsEvidence = z.infer<typeof rightsEvidenceSchema>;
export type CatalogCandidate = z.infer<typeof candidateSchema>;
