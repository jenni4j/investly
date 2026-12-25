import { describe, expect, it } from "vitest";
import { percentChange, validPrice } from "../src/prices.js";

describe("validPrice", () => {
  it.each([0, -1, NaN, Infinity, null, undefined])("treats %s as unknown", (value) => {
    expect(validPrice(value)).toBeNull();
  });
  it("keeps a real price", () => expect(validPrice(12.5)).toBe(12.5));
});

describe("percentChange", () => {
  it("measures the move", () => {
    expect(percentChange(100, 110)).toBeCloseTo(10);
    expect(percentChange(100, 75)).toBeCloseTo(-25);
  });
  it("is unknown, never -100%, when a price is missing", () => {
    expect(percentChange(100, 0)).toBeNull();
    expect(percentChange(100, null)).toBeNull();
    expect(percentChange(0, 100)).toBeNull();
  });
});
