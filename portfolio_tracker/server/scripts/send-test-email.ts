/** Sends one sample alert: npm run alerts:test-email -- you@example.com */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { sendAlertEmail } from "../src/alerts/email.js";

const to = process.argv[2];
if (!to?.includes("@")) {
  console.error("Usage: npm run alerts:test-email -- you@example.com");
  process.exit(1);
}
await sendAlertEmail({
  to,
  stockName: "Example Company",
  ticker: "TEST",
  requestText: "please email me when the stock stops dropping in price at least two days in a row",
  rule: { currency: "USD", match: "all", conditions: [{ type: "streak", direction: "not_down", days: 2, afterReversal: true }] },
  recentCloses: [
    { date: "2026-12-21", close: 102.5 },
    { date: "2026-12-22", close: 99.1 },
    { date: "2026-12-23", close: 99.4 },
    { date: "2026-12-24", close: 100.2 },
  ],
  idempotencyKey: `test-${randomUUID()}`,
});
console.log("Sent. Check the inbox, and the spam folder too.");
