import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

async function requirePath(path: string) {
  try {
    await stat(resolve(path));
  } catch {
    throw new Error(`Missing required SSR build artifact: ${path}`);
  }
}

await Promise.all([
  requirePath(".next/BUILD_ID"),
  requirePath(".next/required-server-files.json"),
  requirePath(".next/server/app"),
  requirePath(".next/server/app-paths-manifest.json"),
]);

const requiredFiles = JSON.parse(await readFile(".next/required-server-files.json", "utf8")) as { config?: { output?: string } };
if (requiredFiles.config?.output === "export") {
  throw new Error("Build is still configured as a static export");
}

const appPaths = JSON.parse(await readFile(".next/server/app-paths-manifest.json", "utf8")) as Record<string, string>;
if (!Object.keys(appPaths).some((route) => route.includes("/api/health/route"))) {
  throw new Error("Node health route is missing from the server manifest");
}

console.log(`SSR build valid: ${Object.keys(appPaths).length} App Router entries, Node server files present, static export disabled.`);
