import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { runDailyCheck } from "./run.js";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Vercel sends CRON_SECRET as a bearer token when it runs the schedule in vercel.json. */
export async function cronHandler(req: Request, res: Response) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(digest(req.headers.authorization ?? ""), digest(`Bearer ${secret}`))) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }
  try {
    const summary = await runDailyCheck();
    // A non-200 makes problems stand out in Vercel's cron logs.
    res.status(summary.otherFailures.length || summary.priceFailures.length ? 500 : 200).json(summary);
  } catch (err) {
    console.error("daily check failed", err);
    res.status(500).json({ error: "daily check failed" });
  }
}
