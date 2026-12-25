import { beforeEach, expect, it, vi } from "vitest";
import { renderAlertEmail, type AlertEmail } from "../src/alerts/email.js";
import type { Bar } from "../src/alerts/evaluate.js";
import { checkAlerts, pricesWorked, type JobDeps } from "../src/alerts/job.js";
import type { AlertEvent, AlertRow } from "../src/alerts/store.js";

let alerts: AlertRow[];
let events: AlertEvent[];
let prices: Record<string, number[]>;
let inbox: AlertEmail[];
let sendError: Error | null;
let deps: JobDeps;

const bars = (closes: number[]): Bar[] => closes.map((close, i) => ({ date: `2026-03-0${i + 1}`, close }));
const alert = (id: string, ticker = "AAPL", extra: Partial<AlertRow> = {}): AlertRow => ({
  id, ticker, user_id: "mom", watchlist_id: 1, stock_name: `${ticker} Inc.`, request_text: "above 10",
  rule: { currency: "USD", match: "all", conditions: [{ type: "price", direction: "above", price: 10 }] },
  status: "active", armed: true, last_checked_date: "2026-03-01", sent_at: null, created_at: "", ...extra,
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  [alerts, events, prices, inbox, sendError] = [[alert("a")], [], { AAPL: [9, 11] }, [], null];
  deps = {
    activeAlerts: async () => alerts.filter((a) => a.status === "active").map((a) => ({ ...a })),
    pendingEvents: async () => events.filter((e) => e.status === "pending").map((e) => ({ ...e })),
    recordEvent: async (alert_id, price_date, recent_closes) => {
      let event = events.find((e) => e.alert_id === alert_id && e.price_date === price_date);
      if (!event) events.push((event = { id: `e${events.length + 1}`, alert_id, price_date, recent_closes, status: "pending", attempts: 0 }));
      return { ...event };
    },
    saveProgress: async (id, state) => { Object.assign(alerts.find((a) => a.id === id)!, state); },
    markSent: async (event) => {
      events.find((e) => e.id === event.id)!.status = "sent";
      alerts.find((a) => a.id === event.alert_id)!.status = "sent";
    },
    markFailed: async (event) => { events.find((e) => e.id === event.id)!.attempts++; },
    userEmail: async (id) => `${id}@example.com`,
    fetchHistory: async (ticker) => {
      if (!prices[ticker]) throw new Error("not found");
      return { currency: "USD", divisor: 1, bars: bars(prices[ticker]) };
    },
    send: vi.fn(async (email) => { if (sendError) throw sendError; inbox.push(email); }),
    wait: async () => {},
  };
});

it("emails once, to the account's address, and never again on a rerun", async () => {
  expect(await checkAlerts(deps)).toMatchObject({ checked: 1, sent: 1 });
  expect(inbox).toMatchObject([{ to: "mom@example.com", idempotencyKey: "alert-event-e1" }]);
  expect(alerts[0]!.status).toBe("sent");
  await checkAlerts(deps);
  expect(inbox).toHaveLength(1);
});

it("saves progress quietly when nothing happened", async () => {
  prices.AAPL = [9, 9.5];
  expect(await checkAlerts(deps)).toMatchObject({ checked: 1, sent: 0 });
  expect(alerts[0]).toMatchObject({ status: "active", last_checked_date: "2026-03-02" });
});

it("keeps an unsent email and delivers it next time, even if the price has moved back", async () => {
  sendError = new Error("Resend is down");
  expect((await checkAlerts(deps)).otherFailures).toHaveLength(1);
  expect(deps.send).toHaveBeenCalledTimes(3);
  expect(alerts[0]!.status).toBe("active");

  sendError = null;
  prices.AAPL = [9, 11, 8];
  expect(await checkAlerts(deps)).toMatchObject({ sent: 1, otherFailures: [] });
  expect(inbox[0]!.recentCloses.at(-1)!.close).toBe(11);
  expect(alerts[0]!.status).toBe("sent");
});

it("doesn't resend when stopped after sending but before saving", async () => {
  events.push({ id: "e1", alert_id: "a", price_date: "2026-03-02", recent_closes: bars([9, 11]), status: "sent", attempts: 1 });
  await checkAlerts(deps);
  expect(inbox).toHaveLength(0);
  expect(alerts[0]!.status).toBe("sent");
});

it("carries on past a bad stock and a broken alert", async () => {
  alerts = [alert("bad", "NOPE"), alert("broken", "MSFT", { rule: {} as never }), alert("ok")];
  prices.MSFT = [9, 11];
  const summary = await checkAlerts(deps);
  expect(summary).toMatchObject({ sent: 1, priceFailures: ["NOPE"] });
  expect(summary.otherFailures).toHaveLength(1);
  expect(pricesWorked(summary)).toBe(true);
  expect(alerts[0]).toMatchObject({ status: "active", last_checked_date: "2026-03-01" });
});

it("counts the run as failed when no prices came back at all", async () => {
  prices = {};
  expect(pricesWorked(await checkAlerts(deps))).toBe(false);
  alerts = [];
  expect(pricesWorked(await checkAlerts(deps))).toBe(true);
});

it("changes and sends nothing on a dry run", async () => {
  const before = structuredClone(alerts);
  expect((await checkAlerts(deps, { dryRun: true })).wouldSend).toEqual(["AAPL (a)"]);
  expect([alerts, events, inbox]).toEqual([before, [], []]);
});

it("writes a clear email and escapes her words", () => {
  const { subject, text, html } = renderAlertEmail(
    { stockName: "Apple\nInc.", ticker: "AAPL", requestText: "<b>above</b> 10", rule: alerts[0]!.rule, recentCloses: bars([9, 11]) },
    "https://investly.dev"
  );
  expect(subject).toBe("Apple Inc. alert: closed at $11.00");
  expect(text).toContain("You asked for an email when it closes at $10.00 or higher.");
  expect(text).toContain("Monday, March 2: $11.00");
  expect(html).toContain("&lt;b&gt;above");
  expect(html).not.toContain("<b>above");
});
