import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const { getUserMock, quoteSummary, createMessage } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  quoteSummary: vi.fn(),
  createMessage: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getUser: getUserMock },
    from: () => ({ select: () => ({ order: async () => ({ data: [] }), then: (ok: (v: unknown) => void) => ok({ data: [] }) }) }),
  }),
}));
vi.mock("yahoo-finance2", () => ({
  default: class {
    quoteSummary = quoteSummary;
    chart = vi.fn().mockRejectedValue(new Error("no chart"));
  },
}));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: createMessage };
  },
}));

let server: Server;
let base: string;

beforeAll(async () => {
  const { default: app } = await import("../src/index.js");
  await new Promise<void>((resolve) => { server = app.listen(0, () => resolve()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); });
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const askBenji = (headers: Record<string, string> = {}) =>
  fetch(`${base}/api/agent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }),
  });

it("reports a failed quote as unknown, not $0", async () => {
  quoteSummary.mockRejectedValue(new Error("not found"));
  const [quote] = await (await fetch(`${base}/api/quotes?tickers=NOPE`)).json();
  expect(quote).toMatchObject({ ticker: "NOPE", lastPrice: null, regularMarketChangePercent: null });
});

it("returns a real quote", async () => {
  quoteSummary.mockResolvedValue({ price: { regularMarketPrice: 50, currency: "CAD", longName: "Shop" } });
  const [quote] = await (await fetch(`${base}/api/quotes?tickers=SHOP.TO`)).json();
  expect(quote).toMatchObject({ lastPrice: 50, currency: "CAD", name: "Shop" });
});

it("refuses Benji without a login, before spending any AI credit", async () => {
  expect((await askBenji()).status).toBe(401);
  getUserMock.mockResolvedValue({ data: { user: null }, error: new Error("bad token") });
  expect((await askBenji({ Authorization: "Bearer forged" })).status).toBe(401);
  expect(createMessage).not.toHaveBeenCalled();
});

it("answers a signed-in user", async () => {
  getUserMock.mockResolvedValue({ data: { user: { id: "u1", email: "a@example.com" } }, error: null });
  createMessage.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "Hello" }] });
  const res = await askBenji({ Authorization: "Bearer good" });
  expect(res.status).toBe(200);
  expect((await res.json()).text).toBe("Hello");
});
