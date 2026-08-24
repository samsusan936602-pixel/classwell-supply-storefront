import { readFile } from "node:fs/promises";

import { buildPublicationReport, partitionCandidates } from "../../src/catalog/publish-candidates";
import { writePublicationArtifactsAtomically } from "../../src/catalog/publication-writer";

const inputPath = process.argv[2] ?? "data/candidates/reviewed.json";
const parsed = JSON.parse(await readFile(inputPath, "utf8")) as unknown;
const input = Array.isArray(parsed)
  ? parsed
  : typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { records?: unknown }).records)
    ? (parsed as { records: unknown[] }).records
    : null;

if (!input) {
  throw new Error(`${inputPath} must contain a JSON array or an object with a records array.`);
}

const generatedAt = new Date().toISOString();
const { publishable } = partitionCandidates(input);
const report = buildPublicationReport(input, generatedAt);
await writePublicationArtifactsAtomically({
  directory: "data/candidates",
  publishable,
  report,
});

console.log(`Publication report: ${report.candidateCount} candidates; ${report.acceptedCount} accepted; ${report.rejectedCount} rejected.`);
for (const item of report.rejectionSummary) console.log(`- ${item.reason}: ${item.count}`);

if (!publishable.length) {
  console.error("No candidates passed access, rights, media, product, and human-review gates. Public catalog was not changed.");
  process.exit(1);
}
console.log("Reviewed candidates exported to the private publishable manifest. Manual storefront catalog replacement is still required.");
