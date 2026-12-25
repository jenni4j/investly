# Investly for Mom: simple watchlist with plain-English email alerts

> On approval, step one is saving this file to the repo as `GOAL.md`. A goal loop runs against it.
> `[ ]` = to do, `[x]` = done and verified, `[J]` = needs Jenni.

## Context

Investly has five tabs, a small monospace font, dense tables and buttons that only appear on hover. The main user will be Jenni's mom, who is almost 60 and comfortable with a computer. She wants to open the app, see her stocks, and type something like *"email me when this stock stops dropping at least two days in a row"*. The app should then watch the stock and email her.

**Outcome:** a clean, reliable, watchlist-first app that turns her sentence into an alert, reads it back in plain English to confirm, checks it after each market close, and emails her once.

### Decisions made
| Topic | Decision |
|---|---|
| Visible | Watchlist (landing page), Charts tab, stock page, Benji chat, notes, Logout |
| Hidden, code kept | Home, Portfolios, Industry, key-metrics grid |
| Checks | Once each weekday after the US close, on final daily prices |
| After sending | One email, marked **Sent**, with a **Turn back on** button |
| Email | Resend, from `alerts@investly.dev` (domain is live, DNS is on Vercel) |
| Recipient | Always the email address on the logged-in account |

## How alerts work

1. She clicks **Email me when…** on a stock and types a sentence.
2. The server asks Claude to convert it into a fixed rule format. Claude does nothing else: it never decides whether an alert fires.
3. **Our code**, not Claude, writes the confirmation from that rule: *"We'll email you when AAPL has gone 2 trading days in a row without closing lower, after a drop."* What she confirms is exactly what runs.
4. She clicks **Yes, set this alert** or **Change it**. If the request is unclear or unsupported, she gets one short question or some examples; nothing is saved.
5. A daily job checks the rules with ordinary arithmetic and sends the email.

### Rule format
One to three conditions, joined by `all` or `any`:

| Type | Example | Fields |
|---|---|---|
| `streak` | stops dropping 2 days in a row; starts going up | direction `up` / `down` / `not_down` / `not_up`, days 1–10, `afterReversal` |
| `price` | hits $150 | `above` / `below`, price |
| `percent_change` | falls 10% in a week | `up` / `down`, percent, over N trading days or since added |
| `extreme` | hits a new 3-month low | `high` / `low`, N trading days (max 252) |

Defaults, always shown in the confirmation:
- "Stops dropping" = `not_down` for N closes (2 if unstated) right after a lower close.
- "Starts going up" = 2 higher closes in a row, following a close that was not higher.
- News, earnings, intraday and buy/sell requests are politely declined with examples.

### Firing rules
- An alert fires only when its condition goes from false to true. If already true when created, the confirmation says so and it waits for the next time (`armed` flag).
- Only completed daily prices count. Today's unfinished price is excluded.
- Holidays bring no new price, so nothing is evaluated. After a missed run, unseen days are checked in order.
- Failed price lookups skip that stock and are logged. They never count as $0.

## Existing bugs to fix
- **Refresh sends logged-in users to login:** `ProtectedRoute.tsx` redirects before `AuthContext.tsx` has loaded the session.
- **Failed quotes look like $0.00 and −100%:** `/api/quotes` returns `lastPrice: 0` on error (confirmed on the live API with a fake ticker). Adding a stock then can save an entry price of 0. Benji's add has the same flaw.
- **Endless loading:** `Watchlist.tsx` and `StockSearch.tsx` don't handle network errors.
- **Silent failures:** add, delete and note-saving ignore database errors.
- **Duplicates:** the Watchlist page and Benji can add the same stock twice; only Charts checks.
- **Hidden buttons:** note and delete appear only on hover, so they are hard to find and fail on touchscreens.
- **Wrong currency:** every price shows `$`, even for non-USD stocks.
- **Search:** query isn't URL-encoded, slow responses can overwrite newer ones, no keyboard support.
- **Open AI endpoint:** `/api/agent` works without login, so anyone can spend the Anthropic credit.

## Work plan: one PR per section

Never push to `main` or merge; Jenni approves. If a PR is waiting, branch the next from it and note the dependency in the description.

### PR 1: Foundation and reliability
- [x] Add `GOAL.md`
- [x] Server tests with `vitest`; `tsx` for `npm run dev`; GitHub Actions running typecheck, build and tests, plus lint on the client
- [x] Fix the bugs above, except the visual ones covered in PR 2
- [x] Return `lastPrice: null` on failure and update every consumer, including hidden pages
- [x] Require a valid Supabase login on `/api/agent` through a shared auth helper
- [x] Fix the existing lint errors (10 errors, 1 warning)

### PR 2: Watchlist-first design
- [x] `src/config/features.ts` lists visible sections; nav and routes read it. `/` and hidden routes redirect to `/watchlist`
- [x] Nav: Watchlist, Charts, Logout
- [x] Readable sans-serif font, body text 16px or larger, strong contrast, click targets 44px or larger
- [x] Split `Watchlist.tsx` into smaller components. Each stock shows name, ticker, price, today's change, change since added, and always-visible Note and Remove icons with tooltips (**Email me when…** arrives with PR 4, so there is never a dead button)
- [x] After Jenni's review: a modern, sortable table instead of cards: coloured ticker tags first, alternating row shades, a 30-day line with its change, notes that pop up on hover, and a large ticker on the stock page
- [x] Drop Industry, Currency and Momentum columns; use words and arrows as well as red/green
- [x] Large, always-visible "Add a stock" search; clear empty, loading and error states with **Try again**
- [x] Prices on the stock page use the right currency (still `$` after PR 1)
- [x] Stock page: chart, About and news, with metrics hidden and a **Back to my watchlist** button
- [x] Benji: watchlist-focused wording; portfolio tools and context switched off while portfolios are hidden
- [x] Login and Register match the simpler app; Register says when to check email

### PR 3: Alert engine (server)
- [x] `supabase/migrations/001_alerts.sql`:
  - `alerts`: user, watchlist item (deleted with it), ticker, original text, rule JSON, status `active`/`sent`/`paused`, `armed`, last checked date, sent time
  - `alert_events`: unique on alert + price date, with delivery status
  - `job_runs`: time and result of each daily run
  - Row-level security: users read and delete only their own alerts; only the server creates or updates them
- [x] `server/src/alerts/`: `rules.ts` (Zod schema), `describe.ts` (rule to English), `evaluate.ts` (pure function), `parse.ts` (Claude), `routes.ts`
- [x] `parse.ts`: `messages.parse` with `zodOutputFormat`, model `claude-haiku-5-5`, low effort (first built on Opus 5.6). Refusals, schema failures and timeouts become a friendly "please rephrase"
- [x] Routes, all requiring login: preview, create, list, turn back on, delete. Server re-validates rules, checks the stock belongs to the user, limits text to 300 characters and active alerts to 20 per user
- [x] Tests: every rule type, reversals, already-true, flat days, holidays, missing data, missed runs
- [x] At least 25 realistic phrasings, including both of Mom's examples, misspellings and unsupported requests, in a script run on demand (uses API credit, so not in CI)

### PR 4: Alert screen
- [x] **Email me when…** panel: text box, clickable examples, preview, confirm or change
- [x] Alerts listed under each stock in plain English: **Watching** or **Sent on Dec 24**, with **Turn back on** and **Delete**
- [x] Shows the address emails go to, and "Last checked …"
- [x] Removing a stock with alerts warns that they go too

### PR 5: Daily check and email
- [x] `GET /api/cron/check-alerts`, rejected without `CRON_SECRET`; scheduled in `server/vercel.json` as `0 22 * * 1-5` UTC (after the US close all year; free plan runs it within that hour)
- [x] Fetch each ticker once, evaluate, send through Resend, record in `alert_events`
- [x] No duplicates: unique event row plus a Resend idempotency key. Failed sends are retried, then picked up the next run; an alert becomes **Sent** only after Resend accepts it
- [x] Email: large plain text with stock, what happened, recent closes, her original words and a link to the app; "for information, not financial advice"
- [x] Commands for a dry run and for a single test email
- [x] Tests: wrong secret, running twice, failed email, one bad ticker not blocking others

### PR 6: Finish
- [x] README updated: features, correct setup, environment variables, how to unhide tabs
- [x] One-page `docs/guide-for-mom.md` with example phrases
- [ ] Full verification below, with fixes

## What Jenni needs to do

| # | Task | Needed for |
|---|---|---|
| J1 | [J] Run `gh auth login` (the GitHub CLI is signed out) | Opening any PR |
| J2 | [J] Run `001_alerts.sql` in the Supabase SQL editor, after checking `watchlist.id` is its primary key | Testing PRs 3–5 |
| J3 | [J] Add the Supabase **service role key** as `SUPABASE_SERVICE_ROLE_KEY` | PRs 3–5 |
| J4 | [J] Create a free Resend account, verify `investly.dev` (records go in Vercel DNS), add `RESEND_API_KEY` | PR 5 |
| J5 | [J] Add `CRON_SECRET` (a long random string), `APP_URL=https://investly.dev` and `ALERT_FROM_EMAIL=alerts@investly.dev` | PR 5 |
| J6 | [J] Make sure Mom's account uses the email she reads | Going live |

Keys go in `server/.env` locally and in the Vercel **server** project; redeploy after adding them. Never paste them in chat or commit them. The service role key bypasses database security, so it must never have a `VITE_` name.

**Cost:** Resend's free tier (100 emails/day) and Vercel's daily schedule are enough. Reading each typed request costs about 0.03 cents of Anthropic credit (measured, Haiku 5.5); daily checks use no AI.

## Done means

All of these are true and were actually checked, not assumed:

- [x] Login lands on the watchlist; refreshing stays there; only Watchlist, Charts and Logout are in the nav; hidden URLs redirect
- [x] Add, note and remove a stock work by mouse, keyboard and phone-width screen; duplicates are refused kindly
- [x] With the API down, pages show a clear message and never $0.00 or −100%
- [ ] *"please email me when the stock stops dropping in price at least two days in a row"* and *"please email me when this stock starts going up"* both produce a correct confirmation and a saved alert
- [x] All unsupported phrasings are declined without saving, and at least 95% of supported ones produce the expected rule
- [x] An unclear request gets a helpful reply and saves nothing
- [ ] A matching alert sends exactly one real email, turns to **Sent**, and doesn't send again when the job reruns
- [ ] **Turn back on** makes it watch again
- [ ] One user cannot see or change another's alerts; the cron, alert and Benji endpoints reject unauthenticated calls
- [ ] The scheduled job has run by itself in production at least once, visible in `job_runs`
- [ ] Client and server typecheck, lint, build and tests pass in CI
- [ ] All six PRs are open with a summary and test notes, and merged by Jenni

## Rules for the goal loop
1. Each round: read this file, check PR feedback, take the first unblocked item, build it, verify it, tick it.
2. Tick a box only with evidence, such as a passing test or a browser check. Put the evidence in the PR.
3. If blocked on a `[J]` item, record it below and continue with anything unblocked.
4. If everything left is blocked on Jenni, **stop** and list exactly what is needed.
5. Never delete existing data, commit secrets, email anyone but Jenni's test account, or add features not listed here.

**Blocked / notes:**
- **Waiting on Jenni:** reviewing and merging the PRs, J2 and J3 (alerts against the real database), J4 and J5 (real emails), J6.
- The PRs are open, each built on the one before: `foundation-and-reliability`, `watchlist-first-design`, `alert-engine`, `alert-screen`, `daily-check-and-email`, `docs-and-finish`, `cheaper-alert-model`. Merge in that order with merge commits, and delete each branch after merging so the next PR points at `main`.
- The "Workers Builds: investly" (Cloudflare) check was already failing on `main` before this work. The site runs on Vercel.
- Browser checks so far used live prices but a stand-in for Supabase, and a stand-in for the alerts API. Repeat them with a real test account after J2 and J3. `alerts/store.ts` hasn't run against a real database yet.
- J2 must be done before PR 4 goes live, or the watchlist shows "We can't show your email alerts right now".
- Phrasing check (`npm run alerts:phrases` in `server/`): over five runs Haiku 5.5 understood 189/190 supported requests and declined 60/60 others. The miss: "back to what it was when I added it" became "or higher" instead of "or lower" once; the confirmation shows this. Opus 5.6 got 34/34 on a slightly shorter list and costs about 40 times more.
- Yahoo leaves a day's close empty for hours after the market shuts; `alerts/bars.ts` uses the final price from its metadata.
- Use Node 22 (`nvm use`); Vite and the Yahoo library don't support Node 20.9.
- Don't run `npm ci --dry-run`: it deletes `node_modules` in this npm version.

## Verification
- **Automated:** in `portfolio_tracker/`, `npm run lint && npm run build`; in `portfolio_tracker/server/`, `npx tsc --noEmit && npm test`
- **In a browser:** run both dev servers and walk through "Done means" with a test account at desktop and phone widths, saving screenshots to the PRs
- **Email end to end:** dry run first, then a price alert that is `armed` and already satisfied on the test account, run the job twice, confirm one email
- **Production:** after merge, check `job_runs` the next weekday evening

## Critical files
All under `portfolio_tracker/`:
- Client: `src/App.tsx`, `src/components/{NavBar,ProtectedRoute,StockSearch,AgentPanel}.tsx`, `src/context/AuthContext.tsx`, `src/pages/{Watchlist,Chart,Login,Register}.tsx`, `src/index.css`
- Server: `server/src/index.ts`, `server/vercel.json`, new `server/src/alerts/`
- Reuse: `makeSupabaseClient` and the Yahoo client in `server/src/index.ts`, `todayString` and `timeAgo` in `src/lib/utils.ts`, `BASE_URL` in `src/lib/api.ts`, and the existing `StockSearch`
