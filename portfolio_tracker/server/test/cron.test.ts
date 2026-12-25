import type { Request, Response } from "express";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const run = vi.hoisted(() => vi.fn());
vi.mock("../src/alerts/run.js", () => ({ runDailyCheck: run }));
const { cronHandler } = await import("../src/alerts/cron.js");

const clean = { checked: 1, sent: 0, wouldSend: [], priceFailures: [], otherFailures: [] };
const call = async (authorization?: string) => {
  let code = 200;
  const res = { status: (c: number) => { code = c; return res; }, json: () => res };
  await cronHandler({ headers: { authorization } } as Request, res as unknown as Response);
  return code;
};
beforeEach(() => { run.mockReset().mockResolvedValue(clean); vi.stubEnv("CRON_SECRET", "s3cret"); });
afterEach(() => { vi.unstubAllEnvs(); });

it("refuses a missing or wrong secret", async () => {
  expect([await call(), await call("Bearer nope"), await call("s3cret")]).toEqual([401, 401, 401]);
  vi.stubEnv("CRON_SECRET", "");
  expect(await call("Bearer ")).toBe(401);
  expect(run).not.toHaveBeenCalled();
});
it("runs with the right secret and flags problems", async () => {
  expect(await call("Bearer s3cret")).toBe(200);
  run.mockResolvedValue({ ...clean, priceFailures: ["X"] });
  expect(await call("Bearer s3cret")).toBe(500);
});
