/** Yahoo sometimes returns nothing, or 0, for a price. Neither is a real price. */
export function validPrice(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

/** Percent change between two prices, or null when either is unknown. */
export function percentChange(from: number | null | undefined, to: number | null | undefined): number | null {
  const start = validPrice(from);
  const end = validPrice(to);
  return start === null || end === null ? null : ((end - start) / start) * 100;
}
