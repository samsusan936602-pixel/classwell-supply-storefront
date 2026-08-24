import { z } from "zod";

import { assertProductionRuntimeConfig, parseRuntimeConfig } from "../src/config/runtime";

try {
  const runtime = parseRuntimeConfig(process.env);
  assertProductionRuntimeConfig(runtime);
  console.log("Production legal configuration is complete.");
} catch (error) {
  const reasons = error instanceof z.ZodError
    ? error.issues.map((issue) => `${issue.path.join(".") || "runtime"}: ${issue.message}`)
    : [error instanceof Error ? error.message : "Unknown runtime configuration error"];
  console.error("Production launch blocked:\n" + reasons.map((reason) => `- ${reason}`).join("\n"));
  process.exit(1);
}
