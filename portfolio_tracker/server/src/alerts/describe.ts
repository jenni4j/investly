import type { Condition, Rule } from "./rules.js";

export function money(value: number, currency: string): string {
  return value.toLocaleString("en-US", { style: "currency", currency });
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const inARow = (n: number) => (n === 1 ? "for 1 trading day" : `${n} trading days in a row`);

function describeCondition(c: Condition, currency: string): string {
  switch (c.type) {
    case "streak": {
      const text = {
        up: { main: `has closed higher ${inARow(c.days)}`, before: "after a day when it didn't rise" },
        down: { main: `has closed lower ${inARow(c.days)}`, before: "after a day when it didn't fall" },
        not_down: { main: `has gone ${plural(c.days, "trading day")}${c.days > 1 ? " in a row" : ""} without closing lower`, before: "after a drop" },
        not_up: { main: `has gone ${plural(c.days, "trading day")}${c.days > 1 ? " in a row" : ""} without closing higher`, before: "after a rise" },
      }[c.direction];
      return c.afterReversal ? `${text.main}, ${text.before}` : text.main;
    }
    case "price":
      return `closes at ${money(c.price, currency)} or ${c.direction === "above" ? "higher" : "lower"}`;
    case "percent_change": {
      const move = `${c.direction === "up" ? "risen" : "fallen"} ${c.percent}% or more`;
      if (c.basis === "trading_days") return `has ${move} over ${plural(c.days!, "trading day")}`;
      const from = money(c.referencePrice!, currency);
      return c.basis === "since_added"
        ? `has ${move} since you added it at ${from}`
        : `has ${move} from its price of ${from}`;
    }
    case "extreme":
      return `closes at its ${c.direction === "high" ? "highest" : "lowest"} price in ${plural(c.days, "trading day")}`;
  }
}

/** Reads after "when Apple …". Written from the rule itself, so it always matches what will be checked. */
export function describeRule(rule: Rule): string {
  return rule.conditions
    .map((c) => describeCondition(c, rule.currency))
    .join(rule.match === "all" ? ", and also " : ", or ");
}
