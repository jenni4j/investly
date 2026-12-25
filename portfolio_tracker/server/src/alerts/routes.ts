import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { getUser, requireUser } from "../auth.js";
import { validPrice } from "../prices.js";
import { fetchPriceHistory } from "./bars.js";
import { describeRule } from "./describe.js";
import { checkRule } from "./evaluate.js";
import { parseRequest } from "./parse.js";
import { completeRule, Rule } from "./rules.js";
import * as store from "./store.js";

const MAX_ACTIVE_ALERTS = 20;
const TOO_MANY = `You already have ${MAX_ACTIVE_ALERTS} alerts running. Please delete one first.`;

const PreviewBody = z.object({
  watchlistId: z.number().int().positive(),
  text: z.string().trim().min(1).max(300),
});
const CreateBody = PreviewBody.extend({ rule: Rule });

const toClient = (alert: store.AlertRow) => ({
  id: alert.id,
  watchlistId: alert.watchlist_id,
  requestText: alert.request_text,
  summary: describeRule(alert.rule),
  status: alert.status,
  sentAt: alert.sent_at,
});

/** Turns an unexpected failure into one friendly message, and logs the real cause. */
const handle = (action: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
  try {
    await action(req, res);
  } catch (err) {
    console.error(`${req.method} ${req.originalUrl} failed`, err);
    res.status(500).json({ error: "Something went wrong. Please try again in a few minutes." });
  }
};

export const alertRoutes = Router();
alertRoutes.use(requireUser);

alertRoutes.get("/", handle(async (_req, res) => {
  const user = getUser(res);
  const [alerts, lastCheckedAt] = await Promise.all([store.listAlerts(user.id), store.lastSuccessfulRun()]);
  res.json({ alerts: alerts.map(toClient), email: user.email, lastCheckedAt });
}));

/** Reads the request and explains the resulting rule. Saves nothing. */
alertRoutes.post("/preview", handle(async (req, res) => {
  const body = PreviewBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "Please describe your alert in 1 to 300 characters." });

  const item = await store.getWatchlistItem(getUser(res).id, body.data.watchlistId);
  if (!item) return res.status(404).json({ error: "That stock isn't on your watchlist any more." });

  const history = await fetchPriceHistory(item.ticker);
  const added = validPrice(item.price_at_entry);
  const prices = {
    currency: history.currency,
    latestClose: history.bars.at(-1)!.close,
    priceWhenAdded: added === null ? null : added / history.divisor,
  };
  const parsed = await parseRequest(body.data.text, { ticker: item.ticker, name: item.name || item.ticker, ...prices });
  if (parsed.outcome !== "rule") return res.json({ understood: false, message: parsed.message });

  const rule = completeRule(parsed.rule, prices);
  res.json({ understood: true, rule, summary: describeRule(rule), alreadyTrue: checkRule(rule, history.bars) === true });
}));

alertRoutes.post("/", handle(async (req, res) => {
  const body = CreateBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "That alert isn't valid. Please write it again." });
  const { watchlistId, text, rule } = body.data;
  const user = getUser(res);

  const item = await store.getWatchlistItem(user.id, watchlistId);
  if (!item) return res.status(404).json({ error: "That stock isn't on your watchlist any more." });
  if ((await store.countActiveAlerts(user.id)) >= MAX_ACTIVE_ALERTS) return res.status(409).json({ error: TOO_MANY });

  const { bars } = await fetchPriceHistory(item.ticker);
  const alert = await store.insertAlert({
    user_id: user.id,
    watchlist_id: item.id,
    ticker: item.ticker,
    stock_name: item.name || item.ticker,
    request_text: text,
    rule,
    armed: checkRule(rule, bars) !== true,
    last_checked_date: bars.at(-1)!.date,
  });
  res.status(201).json({ alert: toClient(alert) });
}));

alertRoutes.post("/:id/reactivate", handle(async (req, res) => {
  const user = getUser(res);
  const id = z.uuid().safeParse(req.params.id);
  const alert = id.success ? await store.getAlert(user.id, id.data) : null;
  if (!alert) return res.status(404).json({ error: "We couldn't find that alert." });
  if (alert.status === "active") return res.json({ alert: toClient(alert) });
  if ((await store.countActiveAlerts(user.id)) >= MAX_ACTIVE_ALERTS) return res.status(409).json({ error: TOO_MANY });

  const { bars } = await fetchPriceHistory(alert.ticker);
  const updated = await store.reactivateAlert(user.id, alert.id, {
    armed: checkRule(alert.rule, bars) !== true,
    last_checked_date: bars.at(-1)!.date,
  });
  res.json({ alert: toClient(updated) });
}));

alertRoutes.delete("/:id", handle(async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success || !(await store.deleteAlert(getUser(res).id, id.data))) {
    return res.status(404).json({ error: "We couldn't find that alert." });
  }
  res.status(204).end();
}));
