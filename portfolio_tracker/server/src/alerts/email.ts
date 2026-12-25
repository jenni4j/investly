import { Resend } from "resend";
import { describeRule, money } from "./describe.js";
import type { Bar } from "./evaluate.js";
import type { Rule } from "./rules.js";

export interface AlertEmail {
  to: string;
  stockName: string;
  ticker: string;
  requestText: string;
  rule: Rule;
  /** Oldest first; the last one is the day the alert was met. */
  recentCloses: Bar[];
  /** Resend ignores a repeat of the same key, so a retry can't send twice. */
  idempotencyKey: string;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const day = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

export function renderAlertEmail(email: Omit<AlertEmail, "to" | "idempotencyKey">, appUrl: string) {
  const { stockName, ticker, requestText, rule, recentCloses } = email;
  const latest = recentCloses.at(-1)!;
  const price = money(latest.close, rule.currency);
  const headline = `${stockName} closed at ${price} on ${day(latest.date)}.`;
  const reason = `You asked for an email when it ${describeRule(rule)}. That has now happened.`;
  const closes = recentCloses.map((bar) => [day(bar.date), money(bar.close, rule.currency)] as const);
  const footer = "This alert is now finished. To get it again, open your watchlist and choose “Turn back on”.";
  const disclaimer = "This email is for information only. It is not financial advice.";

  // No line breaks in the subject, whatever the company is called.
  const subject = `${stockName} alert: closed at ${price}`.replace(/\s+/g, " ");
  const text = [
    headline,
    reason,
    `Your words: “${requestText}”`,
    `Recent closing prices for ${ticker}:\n${closes.map(([date, close]) => `  ${date}: ${close}`).join("\n")}`,
    `See your watchlist: ${appUrl}/watchlist`,
    footer,
    disclaimer,
  ].join("\n\n");

  const e = escapeHtml;
  const html = `<div style="max-width:560px;margin:0 auto;padding:24px;font-family:Arial,sans-serif;font-size:18px;line-height:1.5;color:#1f2937">
<p style="font-size:22px;font-weight:bold;margin:0 0 16px">${e(headline)}</p>
<p>${e(reason)}</p>
<p>Your words: “${e(requestText)}”</p>
<p style="font-weight:bold;margin-bottom:4px">Recent closing prices for ${e(ticker)}</p>
<table style="font-size:18px;border-collapse:collapse">${closes.map(([date, close]) => `<tr><td style="padding:4px 24px 4px 0">${e(date)}</td><td style="padding:4px 0;text-align:right">${e(close)}</td></tr>`).join("")}</table>
<p style="margin:24px 0"><a href="${e(appUrl)}/watchlist" style="display:inline-block;background:#1d4ed8;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">See my watchlist</a></p>
<p>${e(footer)}</p>
<p style="font-size:16px;color:#4b5563">${e(disclaimer)}</p>
</div>`;

  return { subject, text, html };
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export async function sendAlertEmail(email: AlertEmail): Promise<void> {
  const resend = new Resend(requireEnv("RESEND_API_KEY"));
  const from = `Investly <${requireEnv("ALERT_FROM_EMAIL")}>`;
  const appUrl = requireEnv("APP_URL").replace(/\/+$/, "");
  const { error } = await resend.emails.send(
    { from, to: email.to, ...renderAlertEmail(email, appUrl) },
    { idempotencyKey: email.idempotencyKey }
  );
  if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}
