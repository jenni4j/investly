import { z } from "zod";

const days = z.number().int().min(1).max(252);

/** What Claude may produce. Prices are in the stock's main currency unit (pounds, not pence). */
const streak = z.object({
  type: z.literal("streak"),
  direction: z.enum(["up", "down", "not_down", "not_up"]),
  days: z.number().int().min(1).max(10),
  afterReversal: z.boolean(),
});
const price = z.object({
  type: z.literal("price"),
  direction: z.enum(["above", "below"]),
  price: z.number().positive(),
});
const percentChange = z.object({
  type: z.literal("percent_change"),
  direction: z.enum(["up", "down"]),
  percent: z.number().positive().max(1000),
  basis: z.enum(["trading_days", "since_added", "from_now"]),
  days: days.nullable(),
});
const extreme = z.object({
  type: z.literal("extreme"),
  direction: z.enum(["high", "low"]),
  days,
});

const draftConditions = z.discriminatedUnion("type", [streak, price, percentChange, extreme]);
export const DraftRule = z.object({
  match: z.enum(["all", "any"]),
  conditions: z.array(draftConditions).min(1).max(3),
});
export type DraftRule = z.infer<typeof DraftRule>;

/** What is saved: percent rules also carry the price they are measured from. */
const Condition = z.discriminatedUnion("type", [
  streak,
  price,
  percentChange
    .extend({ referencePrice: z.number().positive().nullable() })
    .refine((c) => (c.basis === "trading_days" ? c.days !== null : c.referencePrice !== null), {
      message: "percent rule needs a period or a starting price",
    }),
  extreme,
]);
export const Rule = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  match: z.enum(["all", "any"]),
  conditions: z.array(Condition).min(1).max(3),
});
export type Rule = z.infer<typeof Rule>;
export type Condition = z.infer<typeof Condition>;

/** Fills in starting prices, so a saved rule can be checked and described on its own. */
export function completeRule(
  draft: DraftRule,
  context: { currency: string; latestClose: number; priceWhenAdded: number | null }
): Rule {
  return Rule.parse({
    currency: context.currency,
    match: draft.match,
    conditions: draft.conditions.map((c) => {
      if (c.type !== "percent_change") return c;
      if (c.basis === "trading_days") return { ...c, days: c.days ?? 1, referencePrice: null };
      return { ...c, days: null, referencePrice: c.basis === "from_now" ? context.latestClose : context.priceWhenAdded };
    }),
  });
}
