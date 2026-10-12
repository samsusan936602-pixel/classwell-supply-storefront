import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";

export type PaymentEvent = {
  source?: "charge_response" | "webhook";
  notificationId?: string;
  eventDate?: string;
  receivedAt: string;
  eventType: string;
  transactionId: string;
  merchantReferenceId?: string;
  responseCode?: string;
  amount?: number;
};

export async function appendPaymentEvent(path: string, event: PaymentEvent) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await appendFile(path, `${JSON.stringify(event)}\n`, { encoding: "utf8", mode: 0o600 });
}

export async function findLatestPaymentEvent(path: string, transactionId: string) {
  try {
    const lines = (await readFile(path, "utf8")).trim().split("\n").filter(Boolean);
    const events = lines.flatMap((line) => {
      try { return [JSON.parse(line) as PaymentEvent]; } catch { return []; }
    });
    return events.reverse().find((event) => event.transactionId === transactionId) ?? null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
