import { expect, it } from "vitest";
import { describeRule } from "../src/alerts/describe.js";
import { completeRule, Rule, type DraftRule } from "../src/alerts/rules.js";

const prices = { currency: "USD", latestClose: 345.67, priceWhenAdded: 300 };
const say = (match: "all" | "any", ...conditions: DraftRule["conditions"]) => describeRule(completeRule({ match, conditions }, prices));

it("describes rules in plain English", () => {
  expect(say("all", { type: "streak", direction: "not_down", days: 2, afterReversal: true })).toBe("has gone 2 trading days in a row without closing lower, after a drop");
  expect(say("all", { type: "streak", direction: "up", days: 2, afterReversal: true })).toBe("has closed higher 2 trading days in a row, after a day when it didn't rise");
  expect(say("all", { type: "percent_change", direction: "up", percent: 10, basis: "from_now", days: null })).toBe("has risen 10% or more from its price of $345.67");
  expect(say("all", { type: "percent_change", direction: "down", percent: 5, basis: "since_added", days: null })).toBe("has fallen 5% or more since you added it at $300.00");
  expect(say("any", { type: "price", direction: "above", price: 400 }, { type: "extreme", direction: "low", days: 63 })).toBe("closes at $400.00 or higher, or closes at its lowest price in 63 trading days");
});

it("refuses a percent rule with nothing to measure from", () => {
  const draft: DraftRule = { match: "all", conditions: [{ type: "percent_change", direction: "up", percent: 10, basis: "since_added", days: null }] };
  expect(() => completeRule(draft, { ...prices, priceWhenAdded: null })).toThrow();
  expect(Rule.safeParse({ currency: "USD", ...draft }).success).toBe(false);
});
