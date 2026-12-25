import { fetchPriceHistory } from "./bars.js";
import { sendAlertEmail } from "./email.js";
import { checkAlerts, pricesWorked, type JobSummary } from "./job.js";
import * as store from "./store.js";

const deps = {
  ...store,
  fetchHistory: fetchPriceHistory,
  send: sendAlertEmail,
  wait: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
};

/** Runs the daily check with the real database, prices and email, and logs it in job_runs. */
export async function runDailyCheck({ dryRun = false } = {}): Promise<JobSummary> {
  if (dryRun) return checkAlerts(deps, { dryRun });

  const runId = await store.startRun();
  try {
    const summary = await checkAlerts(deps);
    await store.finishRun(runId, pricesWorked(summary), summary);
    return summary;
  } catch (err) {
    await store.finishRun(runId, false, { error: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
