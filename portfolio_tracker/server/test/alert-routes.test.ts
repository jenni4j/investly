import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { AlertRow } from "../src/alerts/store.js";

const m = vi.hoisted(() => ({ parse: vi.fn(), closes: [10, 9, 9.5], rows: [] as unknown[] }));
const rows = m.rows as AlertRow[];
const ID = "7b0e7c1e-6f0a-4c55-9c53-0f0d6b6b7a11";

vi.mock("@supabase/supabase-js", () => ({
  // The token doubles as the user id.
  createClient: () => ({ auth: { getUser: async (id: string) => ({ data: { user: { id, email: `${id}@example.com` } }, error: null }) } }),
}));
vi.mock("../src/alerts/parse.js", () => ({ parseRequest: m.parse }));
vi.mock("../src/alerts/bars.js", () => ({
  fetchPriceHistory: async () => ({ currency: "USD", divisor: 1, bars: m.closes.map((close, i) => ({ date: `2026-03-0${i + 1}`, close })) }),
}));
vi.mock("../src/alerts/store.js", () => ({
  getWatchlistItem: async (user: string, id: number) => (user === "mom" && id === 1 ? { id: 1, ticker: "AAPL", name: "Apple Inc.", price_at_entry: 8 } : null),
  listAlerts: async (user: string) => rows.filter((r) => r.user_id === user),
  getAlert: async (user: string, id: string) => rows.find((r) => r.user_id === user && r.id === id) ?? null,
  countActiveAlerts: async (user: string) => rows.filter((r) => r.user_id === user && r.status === "active").length,
  insertAlert: async (a: Partial<AlertRow>) => { const row = { id: ID, status: "active", sent_at: null, ...a } as AlertRow; rows.push(row); return row; },
  reactivateAlert: async (_: string, id: string, state: object) => Object.assign(rows.find((r) => r.id === id)!, state, { status: "active", sent_at: null }),
  deleteAlert: async (user: string, id: string) => { const i = rows.findIndex((r) => r.user_id === user && r.id === id); if (i >= 0) rows.splice(i, 1); return i >= 0; },
  lastSuccessfulRun: async () => null,
}));

let server: Server;
let base: string;
beforeAll(async () => {
  const { default: app } = await import("../src/index.js");
  await new Promise<void>((resolve) => { server = app.listen(0, () => resolve()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/alerts`;
});
afterAll(() => { server.close(); });
beforeEach(() => { rows.length = 0; m.parse.mockReset(); m.closes = [10, 9, 9.5]; });

const call = async (method: string, path = "", body?: unknown, user: string | null = "mom") => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(user ? { Authorization: `Bearer ${user}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
};
const price9 = { match: "all", conditions: [{ type: "price", direction: "above", price: 9 }] };
const saved = { currency: "USD", ...price9 };

it("requires a login on every route", async () => {
  for (const [method, path] of [["GET", ""], ["POST", "/preview"], ["POST", ""], ["POST", `/${ID}/reactivate`], ["DELETE", `/${ID}`]] as const) {
    expect((await call(method, path, method === "POST" ? {} : undefined, null)).status).toBe(401);
  }
});

it("previews without saving, and says when it is already true", async () => {
  m.parse.mockResolvedValue({ outcome: "rule", rule: price9 });
  const { body } = await call("POST", "/preview", { watchlistId: 1, text: "above 9" });
  expect(body).toEqual({ understood: true, rule: saved, summary: "closes at $9.00 or higher", alreadyTrue: true });
  expect(rows).toHaveLength(0);
});

it("passes on a question when the request is unclear", async () => {
  m.parse.mockResolvedValue({ outcome: "clarify", message: "What price?" });
  expect((await call("POST", "/preview", { watchlistId: 1, text: "good price" })).body).toEqual({ understood: false, message: "What price?" });
});

it("saves unarmed when already true, armed otherwise", async () => {
  expect((await call("POST", "", { watchlistId: 1, text: "above 9", rule: saved })).status).toBe(201);
  expect(rows[0]).toMatchObject({ user_id: "mom", armed: false, last_checked_date: "2026-03-03" });
  m.closes = [10, 9, 8];
  await call("POST", "", { watchlistId: 1, text: "above 9", rule: saved });
  expect(rows[1]!.armed).toBe(true);
});

it("rejects bad input", async () => {
  expect((await call("POST", "/preview", { watchlistId: 1, text: "x".repeat(301) })).status).toBe(400);
  expect((await call("POST", "/preview", { watchlistId: 1, text: "  " })).status).toBe(400);
  expect((await call("POST", "", { watchlistId: 1, text: "x", rule: { ...saved, conditions: [] } })).status).toBe(400);
  expect((await call("DELETE", "/not-an-id")).status).toBe(404);
  expect(m.parse).not.toHaveBeenCalled();
});

it("keeps users apart", async () => {
  await call("POST", "", { watchlistId: 1, text: "above 9", rule: saved });
  expect((await call("GET", "", undefined, "stranger")).body.alerts).toEqual([]);
  expect((await call("POST", "", { watchlistId: 1, text: "x", rule: saved }, "stranger")).status).toBe(404);
  expect((await call("POST", `/${ID}/reactivate`, {}, "stranger")).status).toBe(404);
  expect((await call("DELETE", `/${ID}`, undefined, "stranger")).status).toBe(404);
  expect(rows).toHaveLength(1);
});

it("lists, turns back on and deletes", async () => {
  await call("POST", "", { watchlistId: 1, text: "above 9", rule: saved });
  Object.assign(rows[0]!, { status: "sent", sent_at: "2026-03-03T22:00:00Z" });
  expect((await call("GET")).body).toMatchObject({ email: "mom@example.com", alerts: [{ status: "sent", summary: "closes at $9.00 or higher" }] });
  expect((await call("POST", `/${ID}/reactivate`, {})).body.alert).toMatchObject({ status: "active", sentAt: null });
  expect((await call("DELETE", `/${ID}`)).status).toBe(204);
  expect(rows).toHaveLength(0);
});

it("stops at 20 active alerts", async () => {
  for (let i = 0; i < 20; i++) rows.push({ user_id: "mom", status: "active" } as AlertRow);
  expect((await call("POST", "", { watchlistId: 1, text: "above 9", rule: saved })).status).toBe(409);
});
