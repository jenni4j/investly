import { describe, expect, it } from "vitest";
import { lastSession } from "../src/session.js";

const at = (iso: string, close: number) => ({ date: new Date(iso), close });

describe("lastSession", () => {
  it("keeps only the latest trading day, in the exchange's time", () => {
    const quotes = [at("2026-12-23T20:55:00Z", 1), at("2026-12-24T14:30:00Z", 2), at("2026-12-24T17:55:00Z", 3)];
    expect(lastSession(quotes, "America/New_York")).toEqual([
      { time: "9:30 AM", close: 2 },
      { time: "12:55 PM", close: 3 },
    ]);
  });

  it("does not split a day that crosses midnight UTC", () => {
    const quotes = [at("2026-12-23T23:30:00Z", 1), at("2026-12-24T00:30:00Z", 2)];
    expect(lastSession(quotes, "Asia/Tokyo")).toHaveLength(2);
  });

  it("returns nothing without prices", () => expect(lastSession([])).toEqual([]));
});
