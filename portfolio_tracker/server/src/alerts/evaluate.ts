import type { Condition, Rule } from "./rules.js";

export interface Bar {
  /** Trading date on the stock's own exchange, YYYY-MM-DD. */
  date: string;
  close: number;
}

/** Whether a condition holds at bars[index]; null when there isn't enough history to know. */
function checkCondition(c: Condition, bars: Bar[], index: number): boolean | null {
  const close = (i: number) => bars[i]!.close;

  switch (c.type) {
    case "streak": {
      const first = index - c.days; // the close the streak is measured from
      if (first < 0) return null;
      const holds = (i: number) => {
        const change = close(i) - close(i - 1);
        return { up: change > 0, down: change < 0, not_down: change >= 0, not_up: change <= 0 }[c.direction];
      };
      for (let i = first + 1; i <= index; i++) if (!holds(i)) return false;
      if (!c.afterReversal) return true;
      return first === 0 ? null : !holds(first);
    }
    case "price":
      return c.direction === "above" ? close(index) >= c.price : close(index) <= c.price;
    case "percent_change": {
      let from = c.referencePrice;
      if (c.basis === "trading_days") {
        if (index < c.days!) return null;
        from = close(index - c.days!);
      }
      // The tolerance stops floating-point dust from hiding an exact 10% move.
      const percent = (close(index) / from! - 1) * 100;
      return c.direction === "up" ? percent >= c.percent - 1e-9 : percent <= -c.percent + 1e-9;
    }
    case "extreme": {
      if (index < c.days) return null;
      const earlier = bars.slice(index - c.days, index).map((bar) => bar.close);
      return c.direction === "high" ? close(index) > Math.max(...earlier) : close(index) < Math.min(...earlier);
    }
  }
}

export function checkRule(rule: Rule, bars: Bar[], index = bars.length - 1): boolean | null {
  const results = rule.conditions.map((c) => checkCondition(c, bars, index));
  const decisive = rule.match === "any";
  if (results.includes(decisive)) return decisive;
  return results.includes(null) ? null : !decisive;
}

export interface AlertState {
  armed: boolean;
  lastCheckedDate: string;
}

/** Works through every unseen day in order, stopping at the first one where the alert should be sent. */
export function advance(rule: Rule, state: AlertState, bars: Bar[]): AlertState & { firedIndex: number | null } {
  let { armed, lastCheckedDate } = state;
  for (let i = 0; i < bars.length; i++) {
    const { date } = bars[i]!;
    if (date <= lastCheckedDate) continue;
    lastCheckedDate = date;
    const result = checkRule(rule, bars, i);
    if (result === null) continue;
    if (result && armed) return { armed: false, lastCheckedDate, firedIndex: i };
    if (!result) armed = true;
  }
  return { armed, lastCheckedDate, firedIndex: null };
}
