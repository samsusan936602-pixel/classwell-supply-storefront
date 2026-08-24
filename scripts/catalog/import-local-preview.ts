import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { buildLocalPreviewProducts, selectLatestCompleteObservations } from "../../src/catalog/local-preview";

const candidateRoot = join(process.cwd(), "data", "candidates");
const outputPath = join(candidateRoot, "local-preview-catalog.json");

async function observationFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return observationFiles(path);
    return entry.name === "crawl-observations.jsonl" ? [path] : [];
  }));
  return nested.flat();
}

const files = await observationFiles(candidateRoot);
const orderedFiles = await Promise.all(files.map(async (path) => ({ path, modifiedAt: (await stat(path)).mtimeMs })));
orderedFiles.sort((left, right) => left.modifiedAt - right.modifiedAt);

const runs = await Promise.all(orderedFiles.map(async ({ path }) => (await readFile(path, "utf8"))
  .split(/\r?\n/)
  .filter(Boolean)
  .flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  })));

const products = buildLocalPreviewProducts(selectLatestCompleteObservations(runs));
await mkdir(candidateRoot, { recursive: true });
await writeFile(outputPath, JSON.stringify({ generatedAt: new Date().toISOString(), products }, null, 2) + "\n");
console.log(`Local preview import: ${products.length} candidate products written to ${outputPath}`);
