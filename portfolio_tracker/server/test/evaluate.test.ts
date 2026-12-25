import { describe, expect, it } from "vitest";
import { advance, checkRule, type Bar } from "../src/alerts/evaluate.js";
import type { Condition, Rule } from "../src/alerts/rules.js";

const bars = (...closes: number[]): Bar[] => closes.map((close, i) => ({ date: `2026-03-${String(i + 1).padStart(2, "0")}`, close }));
const rule = (...conditions: Condition[]): Rule => ({ currency: "USD", match: "all", conditions });
const streak = (direction: "up" | "down" | "not_down" | "not_up", days: number, afterReversal = false) =>
  rule({ type: "streak", direction, days, afterReversal });
const percent = (direction: "up" | "down", pct: number, days: number | null, referencePrice: number | null = null) =>
  rule({ type: "percent_change", direction, percent: pct, basis: days ? "trading_days" : "from_now", days, referencePrice });

describe("streak", () => {
  const stopsDropping = streak("not_down", 2, true);
  it.each([
    ["two days without a drop, after a drop", [10, 9, 9.5, 9.6], true],
    ["flat days count as not dropping", [10, 9, 9, 9], true],
    ["only one day so far", [10, 9, 9.5], false],
    ["dropped again", [10, 9, 9.5, 9.4], false],
    ["no drop beforehand", [8, 9, 9.5, 9.6], false],
    ["not enough history", [9, 9.5, 9.6], null],
  ])("stops dropping: %s", (_, closes, expected) => expect(checkRule(stopsDropping, bars(...closes))).toBe(expected));

  it.each([
    ["two rises after a fall", [10, 9, 9.5, 9.6], true],
    ["two rises after a flat day", [9, 9, 9.5, 9.6], true],
    ["a flat day is not a rise", [10, 9, 9, 9.6], false],
    ["already rising for longer", [8, 9, 9.5, 9.6], false],
  ])("starts going up: %s", (_, closes, expected) => expect(checkRule(streak("up", 2, true), bars(...closes))).toBe(expected));

  it("counts a plain run", () => {
    expect(checkRule(streak("down", 3), bars(10, 9, 8, 7))).toBe(true);
    expect(checkRule(streak("down", 3), bars(10, 9, 9, 7))).toBe(false);
    expect(checkRule(streak("not_up", 2), bars(10, 10, 9))).toBe(true);
    expect(checkRule(streak("down", 3), bars(10, 9, 8))).toBeNull();
  });
});

describe("price, percent and extreme", () => {
  it("includes the exact target price", () => {
    const at = (direction: "above" | "below", close: number) => checkRule(rule({ type: "price", direction, price: 150 }), bars(close));
    expect([at("above", 150), at("above", 149.99), at("below", 150), at("below", 150.01)]).toEqual([true, false, true, false]);
  });
  it("measures a move over a period", () => {
    expect(checkRule(percent("down", 10, 2), bars(100, 95, 90))).toBe(true);
    expect(checkRule(percent("down", 10, 2), bars(100, 95, 90.1))).toBe(false);
    expect(checkRule(percent("up", 10, 1), bars(110))).toBeNull();
  });
  it("counts an exact percentage despite floating point", () => {
    expect(checkRule(percent("up", 10, null, 1.1), bars(1.21))).toBe(true);
  });
  it("needs a strictly new high or low", () => {
    const low = rule({ type: "extreme", direction: "low", days: 3 });
    expect(checkRule(low, bars(10, 9, 11, 8.9))).toBe(true);
    expect(checkRule(low, bars(10, 9, 11, 9))).toBe(false);
    expect(checkRule(low, bars(9, 11, 8))).toBeNull();
  });
});

describe("combined conditions", () => {
  const above: Condition = { type: "price", direction: "above", price: 10 };
  const needsHistory: Condition = { type: "extreme", direction: "high", days: 50 };
  it("joins with and / or, and stays unknown only when it has to", () => {
    expect(checkRule({ ...rule(above, needsHistory), match: "any" }, bars(11))).toBe(true);
    expect(checkRule({ ...rule(above, needsHistory), match: "any" }, bars(9))).toBeNull();
    expect(checkRule(rule(above, needsHistory), bars(9))).toBe(false);
    expect(checkRule(rule(above, needsHistory), bars(11))).toBeNull();
  });
});

describe("advance", () => {
  const above10 = rule({ type: "price", direction: "above", price: 10 });
  const start = { armed: true, lastCheckedDate: "2026-03-01" };

  it("fires on the first matching day, even after missed runs", () => {
    expect(advance(above10, start, bars(9, 9, 11, 9, 12))).toEqual({ armed: false, lastCheckedDate: "2026-03-03", firedIndex: 2 });
  });
  it("does nothing on a holiday, when there is no new price", () => {
    expect(advance(above10, { armed: true, lastCheckedDate: "2026-03-02" }, bars(9, 11))).toEqual({ armed: true, lastCheckedDate: "2026-03-02", firedIndex: null });
  });
  it("waits for the next time when the condition was already true", () => {
    const already = { armed: false, lastCheckedDate: "2026-03-01" };
    expect(advance(above10, already, bars(11, 12, 13)).firedIndex).toBeNull();
    expect(advance(above10, already, bars(11, 9, 13)).firedIndex).toBe(2);
  });
  it("treats unknown days as no news", () => {
    const result = advance(rule({ type: "extreme", direction: "high", days: 5 }), start, bars(1, 2, 3));
    expect(result).toEqual({ armed: true, lastCheckedDate: "2026-03-03", firedIndex: null });
  });
});
