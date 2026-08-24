import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import nextConfig from "../next.config";

describe("Node.js SSR architecture", () => {
  it("does not emit a static export and keeps server image optimization enabled", () => {
    expect(nextConfig.output).not.toBe("export");
    expect(nextConfig.images?.unoptimized).not.toBe(true);
  });

  it("exposes a health handler on the Node.js runtime", () => {
    const routePath = resolve("src/app/api/health/route.ts");
    expect(existsSync(routePath), "Node health route must exist").toBe(true);
    if (!existsSync(routePath)) return;
    const source = readFileSync(routePath, "utf8");
    expect(source).toContain('runtime = "nodejs"');
    expect(source).toMatch(/export\s+(async\s+)?function\s+GET/);
  });
});
