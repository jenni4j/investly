import type { PriceHistory } from "./bars.js";
import type { AlertEmail } from "./email.js";
import { advance, type Bar } from "./evaluate.js";
import type { AlertEvent, AlertRow } from "./store.js";

/** Everything the job touches, so tests can run it without a database or email. */
export interface JobDeps {
  activeAlerts(): Promise<AlertRow[]>;
  pendingEvents(): Promise<AlertEvent[]>;
  /** Returns the existing event if this alert already has one for that date. */
  recordEvent(alertId: string, priceDate: string, recentCloses: Bar[]): Promise<AlertEvent>;
  saveProgress(alertId: string, state: { armed: boolean; last_checked_date: string }): Promise<void>;
  markSent(event: AlertEvent): Promise<void>;
  markFailed(event: AlertEvent, error: string): Promise<void>;
  userEmail(userId: string): Promise<string | null>;
  fetchHistory(ticker: string): Promise<PriceHistory>;
  send(email: AlertEmail): Promise<void>;
  wait(ms: number): Promise<void>;
}

export interface JobSummary {
  checked: number;
  sent: number;
  /** Dry run only: alerts that would have been emailed. */
  wouldSend: string[];
  priceFailures: string[];
  otherFailures: string[];
}

const SEND_ATTEMPTS = 3;
const TICKERS_AT_ONCE = 5;
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

export async function checkAlerts(deps: JobDeps, { dryRun = false } = {}): Promise<JobSummary> {
  const summary: JobSummary = { checked: 0, sent: 0, wouldSend: [], priceFailures: [], otherFailures: [] };
  const [alerts, pending] = await Promise.all([deps.activeAlerts(), deps.pendingEvents()]);
  const pendingByAlert = new Map(pending.map((event) => [event.alert_id, event]));

  const deliver = async (alert: AlertRow, event: AlertEvent) => {
    if (event.status !== "sent") {
      const to = await deps.userEmail(alert.user_id);
      if (!to) throw new Error("the account has no email address");
      for (let attempt = 1; ; attempt++) {
        try {
          await deps.send({
            to,
            stockName: alert.stock_name,
            ticker: alert.ticker,
            requestText: alert.request_text,
            rule: alert.rule,
            recentCloses: event.recent_closes,
            idempotencyKey: `alert-event-${event.id}`,
          });
          break;
        } catch (err) {
          if (attempt === SEND_ATTEMPTS) {
            await deps.markFailed(event, message(err));
            throw err;
          }
          await deps.wait(attempt * 1000);
        }
      }
      summary.sent++;
    }
    await deps.markSent(event);
  };

  const checkOne = async (alert: AlertRow, history: PriceHistory) => {
    const { bars } = history;
    const result = advance(alert.rule, { armed: alert.armed, lastCheckedDate: alert.last_checked_date }, bars);
    summary.checked++;

    if (dryRun) {
      if (result.firedIndex !== null) summary.wouldSend.push(`${alert.ticker} (${alert.id})`);
      return;
    }
    // Record the event before saving progress: if we stop in between, the next run finds it again.
    const fired =
      result.firedIndex === null
        ? null
        : await deps.recordEvent(alert.id, bars[result.firedIndex]!.date, bars.slice(Math.max(0, result.firedIndex - 4), result.firedIndex + 1));
    if (result.lastCheckedDate !== alert.last_checked_date) {
      await deps.saveProgress(alert.id, { armed: result.armed, last_checked_date: result.lastCheckedDate });
    }
    if (fired) await deliver(alert, fired);
  };

  // One alert's problem must never stop the others.
  const guarded = async (alert: AlertRow, action: () => Promise<void>) => {
    try {
      await action();
    } catch (err) {
      console.error(`alert ${alert.id} failed`, err);
      summary.otherFailures.push(`${alert.ticker} (${alert.id}): ${message(err)}`);
    }
  };

  // Emails that couldn't be sent last time go first, and don't need prices.
  const byTicker = new Map<string, AlertRow[]>();
  for (const alert of alerts) {
    const unsent = pendingByAlert.get(alert.id);
    if (unsent) {
      if (dryRun) summary.wouldSend.push(`${alert.ticker} (${alert.id}, retry)`);
      else await guarded(alert, () => deliver(alert, unsent));
    } else {
      byTicker.set(alert.ticker, [...(byTicker.get(alert.ticker) ?? []), alert]);
    }
  }

  const queue = [...byTicker];
  await Promise.all(
    Array.from({ length: TICKERS_AT_ONCE }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [ticker, group] = next;
        let history: PriceHistory;
        try {
          history = await deps.fetchHistory(ticker);
        } catch (err) {
          console.error(`prices failed for ${ticker}`, err);
          summary.priceFailures.push(ticker);
          continue;
        }
        for (const alert of group) await guarded(alert, () => checkOne(alert, history));
      }
    })
  );
  return summary;
}

/** False when nothing could be checked, which points to Yahoo being down rather than one bad stock. */
export const pricesWorked = (summary: JobSummary) => summary.checked > 0 || summary.priceFailures.length === 0;
