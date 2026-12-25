/** Runs the daily check by hand: npm run alerts:check -- --dry-run (without --dry-run it sends real emails). */
import "dotenv/config";
import { runDailyCheck } from "../src/alerts/run.js";

console.log(await runDailyCheck({ dryRun: process.argv.includes("--dry-run") }));
