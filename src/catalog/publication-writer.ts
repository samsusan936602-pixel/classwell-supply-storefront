import { access, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function exists(path: string) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function writeArtifactPairAtomically(input: {
  directory: string;
  first: { name: string; content: string };
  second: { name: string; content: string };
}, operations: { rename: typeof rename }) {
  await mkdir(input.directory, { recursive: true });
  const firstPath = join(input.directory, input.first.name);
  const secondPath = join(input.directory, input.second.name);
  const nonce = `${process.pid}-${Date.now()}`;
  const firstTempPath = `${firstPath}.${nonce}.tmp`;
  const secondTempPath = `${secondPath}.${nonce}.tmp`;
  const firstBackupPath = `${firstPath}.${nonce}.bak`;
  const secondBackupPath = `${secondPath}.${nonce}.bak`;
  const firstExisted = await exists(firstPath);
  const secondExisted = await exists(secondPath);
  let firstBackedUp = false;
  let secondBackedUp = false;
  let firstCommitted = false;
  let secondCommitted = false;

  try {
    await Promise.all([
      writeFile(firstTempPath, input.first.content),
      writeFile(secondTempPath, input.second.content),
    ]);
    if (firstExisted) {
      await operations.rename(firstPath, firstBackupPath);
      firstBackedUp = true;
    }
    if (secondExisted) {
      await operations.rename(secondPath, secondBackupPath);
      secondBackedUp = true;
    }
    await operations.rename(firstTempPath, firstPath);
    firstCommitted = true;
    await operations.rename(secondTempPath, secondPath);
    secondCommitted = true;
    await Promise.all([
      rm(firstBackupPath, { force: true }),
      rm(secondBackupPath, { force: true }),
    ]);
  } catch (error) {
    await Promise.all([
      rm(firstTempPath, { force: true }),
      rm(secondTempPath, { force: true }),
      ...(firstCommitted ? [rm(firstPath, { force: true })] : []),
      ...(secondCommitted ? [rm(secondPath, { force: true })] : []),
    ]);
    if (firstBackedUp && await exists(firstBackupPath)) await operations.rename(firstBackupPath, firstPath);
    if (secondBackedUp && await exists(secondBackupPath)) await operations.rename(secondBackupPath, secondPath);
    await Promise.all([
      rm(firstBackupPath, { force: true }),
      rm(secondBackupPath, { force: true }),
    ]);
    throw error;
  }
}

function reportGeneratedAt(report: unknown) {
  return typeof report === "object" && report !== null && "generatedAt" in report
    ? (report as { generatedAt?: unknown }).generatedAt
    : new Date().toISOString();
}

export async function writePublicationArtifactsAtomically(input: {
  directory: string;
  publishable: unknown;
  report: unknown;
}, operations: { rename: typeof rename } = { rename }) {
  const manifestJson = JSON.stringify({
    generatedAt: reportGeneratedAt(input.report),
    records: input.publishable,
  }, null, 2) + "\n";
  const reportJson = JSON.stringify(input.report, null, 2) + "\n";

  await writeArtifactPairAtomically({
    directory: input.directory,
    first: { name: "publishable.json", content: manifestJson },
    second: { name: "publication-report.json", content: reportJson },
  }, operations);
}

export async function writeCandidateExportArtifactsAtomically(input: {
  directory: string;
  records: unknown;
  report: unknown;
}, operations: { rename: typeof rename } = { rename }) {
  const recordsJson = JSON.stringify({
    generatedAt: reportGeneratedAt(input.report),
    records: input.records,
  }, null, 2) + "\n";
  const reportJson = JSON.stringify(input.report, null, 2) + "\n";

  await writeArtifactPairAtomically({
    directory: input.directory,
    first: { name: "candidate-export.json", content: recordsJson },
    second: { name: "candidate-export-report.json", content: reportJson },
  }, operations);
}
