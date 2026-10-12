import { NextResponse } from "next/server";

import { parseRuntimeConfig } from "@/config/runtime";

export async function GET() {
  const config = parseRuntimeConfig(process.env);
  if (!config.authorizeNetPublicApiLoginId || !config.authorizeNetPublicClientKey) {
    return NextResponse.json({ error: "Secure payment is unavailable." }, { status: 503 });
  }
  return NextResponse.json({ apiLoginId: config.authorizeNetPublicApiLoginId, clientKey: config.authorizeNetPublicClientKey });
}
