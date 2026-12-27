import "dotenv/config";
import express from "express";
import cors from "cors";
import YahooFinance from "yahoo-finance2";
import Anthropic from "@anthropic-ai/sdk";
import { cronHandler } from "./alerts/cron.js";
import { alertRoutes } from "./alerts/routes.js";
import { getUser, makeSupabaseClient, requireUser } from "./auth.js";
import { PORTFOLIOS_ENABLED } from "./features.js";
import { lastSession } from "./session.js";
import { percentChange, validPrice } from "./prices.js";

const app = express();
const yf = new YahooFinance();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

app.use(cors());
app.use(express.json());
app.use("/api/alerts", alertRoutes);
app.get("/api/cron/check-alerts", cronHandler);

type MomentumStatus = "positive" | "neutral" | "negative";

interface MomentumResult {
  status: MomentumStatus;
  score: number;
  fiveDayReturn: number;
  priceVsEma10: number;
  ema5VsEma10: number;
  explanation: string;
}

function ema(values: number[], period: number): number {
  const multiplier = 2 / (period + 1);
  return values.slice(1).reduce(
    (current, value) => value * multiplier + current * (1 - multiplier),
    values[0]!
  );
}

function calculateMomentum(closes: number[]): MomentumResult | null {
  if (closes.length < 10) return null;

  const recent = closes.slice(-10);
  const latest = recent[recent.length - 1]!;
  const fiveDayReturn = ((latest / recent[recent.length - 6]!) - 1) * 100;
  const ema5 = ema(recent.slice(-5), 5);
  const ema10 = ema(recent, 10);
  const priceVsEma10 = ((latest / ema10) - 1) * 100;
  const ema5VsEma10 = ((ema5 / ema10) - 1) * 100;

  const signals = [
    fiveDayReturn > 2 ? 1 : fiveDayReturn < -2 ? -1 : 0,
    latest > ema10 ? 1 : -1,
    ema5 > ema10 ? 1 : -1,
  ];
  const score = signals.reduce((total, signal) => total + signal, 0);
  const status: MomentumStatus = score >= 2 ? "positive" : score <= -2 ? "negative" : "neutral";
  const direction = (value: number) => value >= 0 ? `+${value.toFixed(1)}%` : `${value.toFixed(1)}%`;

  return {
    status,
    score,
    fiveDayReturn,
    priceVsEma10,
    ema5VsEma10,
    explanation: `5-day return ${direction(fiveDayReturn)}; price ${direction(priceVsEma10)} vs 10-day EMA; 5-day EMA ${direction(ema5VsEma10)} vs 10-day EMA.`,
  };
}

app.get("/api/quotes", async (req, res) => {
  try {
    const tickers = req.query.tickers?.toString();
    if (!tickers) return res.status(400).json({ error: "tickers required" });

    const symbols = tickers.split(",");

    const mapped = await Promise.all(
      symbols.map(async (ticker) => {
        try {
          const period1 = new Date();
          period1.setDate(period1.getDate() - 35);
          const [summary, chart] = await Promise.all([
            yf.quoteSummary(ticker, { modules: ["assetProfile", "price"] }),
            yf.chart(ticker, { interval: "1d", period1, period2: new Date() }).catch(() => null),
          ]);
          const closes = chart?.quotes
            .filter((quote) => quote.close != null)
            .map((quote) => quote.close as number) ?? [];
          return {
            ticker,
            name: summary.price?.longName ?? ticker,
            description: summary.assetProfile?.industry ?? "",
            industry: summary.assetProfile?.industry ?? "Unknown",
            lastPrice: validPrice(summary.price?.regularMarketPrice),
            regularMarketChangePercent: summary.price?.regularMarketChangePercent ?? null,
            currency: summary.price?.currency ?? "USD",
            momentum: calculateMomentum(closes),
            recentCloses: closes.slice(-22),
          };
        } catch (err) {
          console.error(`quote failed for ${ticker}`, err instanceof Error ? err.message : err);
          return { ticker, name: ticker, description: "", industry: "Unknown", lastPrice: null, regularMarketChangePercent: null, currency: "USD", momentum: null, recentCloses: [] };
        }
      })
    );

    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "failed to fetch yahoo finance data" });
  }
});

app.get("/api/history", async (req, res) => {
  try {
    const ticker = req.query.ticker?.toString();
    const period = req.query.period?.toString() ?? "1m";

    if (!ticker) return res.status(400).json({ error: "ticker required" });

    const now = new Date();
    const period1 = new Date(now);
    let interval: "5m" | "1d" | "1wk" | "1mo";
    let dateFormatter: (d: Date) => string;

    switch (period) {
      case "1d":
        // Look back far enough to find a trading day after a weekend or holiday; lastSession picks it out.
        period1.setDate(now.getDate() - 7);
        interval = "5m";
        dateFormatter = (d) => d.toISOString();
        break;
      case "6m":
        period1.setMonth(now.getMonth() - 6);
        interval = "1d";
        dateFormatter = (d) => d.toISOString().slice(0, 10);
        break;
      case "1y":
        period1.setFullYear(now.getFullYear() - 1);
        interval = "1wk";
        dateFormatter = (d) => d.toISOString().slice(0, 10);
        break;
      case "5y":
        period1.setFullYear(now.getFullYear() - 5);
        interval = "1mo";
        dateFormatter = (d) => d.toISOString().slice(0, 10);
        break;
      default: // 1m
        period1.setMonth(now.getMonth() - 1);
        interval = "1d";
        dateFormatter = (d) => d.toISOString().slice(0, 10);
    }

    const result = await yf.chart(ticker, { interval, period1, period2: now, includePrePost: false });
    const quotes = result.quotes.filter((q) => q.close != null);
    if (period === "1d") {
      return res.json(lastSession(quotes, result.meta.exchangeTimezoneName).map(({ time, close }) => ({ date: time, close })));
    }
    const data = quotes
      .map((q) => ({
        date: dateFormatter(q.date),
        close: q.close as number,
      }));

    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "failed to fetch historical data" });
  }
});

app.get("/api/metrics", async (req, res) => {
  try {
    const ticker = req.query.ticker?.toString();
    if (!ticker) return res.status(400).json({ error: "ticker required" });

    const summary = await yf.quoteSummary(ticker, {
      modules: ["summaryDetail", "defaultKeyStatistics", "financialData", "price", "assetProfile"],
    });

    const sd = summary.summaryDetail;
    const ks = summary.defaultKeyStatistics;
    const fd = summary.financialData;
    const pr = summary.price;
    const ap = summary.assetProfile;

    res.json({
      description: ap?.longBusinessSummary ?? null,
      marketCap: pr?.marketCap ?? sd?.marketCap ?? null,
      trailingPE: sd?.trailingPE ?? null,
      forwardPE: sd?.forwardPE ?? null,
      priceToBook: ks?.priceToBook ?? null,
      evToEbitda: ks?.enterpriseToEbitda ?? null,
      eps: ks?.trailingEps ?? null,
      dividendYield: sd?.dividendYield ?? null,
      beta: sd?.beta ?? null,
      fiftyTwoWeekHigh: sd?.fiftyTwoWeekHigh ?? null,
      fiftyTwoWeekLow: sd?.fiftyTwoWeekLow ?? null,
      avgVolume: sd?.averageVolume ?? null,
      shortRatio: ks?.shortRatio ?? null,
      revenue: fd?.totalRevenue ?? null,
      profitMargin: fd?.profitMargins ?? null,
      returnOnEquity: fd?.returnOnEquity ?? null,
      debtToEquity: fd?.debtToEquity ?? null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "failed to fetch metrics" });
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const query = req.query.q?.toString();
    if (!query) return res.json([]);

    const results = await yf.search(query, {}, { validateResult: false }) as any;

    const stocks =
      results.quotes
        ?.filter((q: any) => q.symbol && q.shortname && !["FUTURE", "OPTION"].includes(q.quoteType))
        .slice(0, 10)
        .map((q: any) => ({
          symbol: q.symbol,
          name: q.longname ?? q.shortname,
          exchange: q.exchDisp ?? q.exchange
        })) ?? [];

    res.json(stocks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "search failed" });
  }
});

app.get("/api/news", async (req, res) => {
  try {
    const tickers = req.query.tickers?.toString();
    if (!tickers) return res.status(400).json({ error: "tickers required" });

    const symbols = [...new Set(tickers.split(",").filter(Boolean))];
    const limit = Math.min(parseInt(req.query.limit?.toString() ?? "1") || 1, 10);
    const sevenDaysAgo = Date.now() / 1000 - 7 * 24 * 3600;

    const results = await Promise.allSettled(
      symbols.map(async (ticker) => {
        const r = await yf.search(ticker, {}, { validateResult: false }) as any;
        const items: any[] = r.news ?? [];
        if (!items.length) return [];

        const tickerUpper = ticker.toUpperCase();
        const matched = items
          .filter((n: any) =>
            Array.isArray(n.relatedTickers) &&
            n.relatedTickers.some((t: string) => t.toUpperCase() === tickerUpper)
          )
          .slice(0, limit);

        return matched
          .map((item: any) => {
            const publishedAt = item.providerPublishTime instanceof Date
              ? item.providerPublishTime.getTime() / 1000
              : (item.providerPublishTime ?? 0);
            if (publishedAt < sevenDaysAgo) return null;
            return { uuid: item.uuid, title: item.title, publisher: item.publisher, link: item.link, publishedAt, ticker };
          })
          .filter(Boolean);
      })
    );

    const news = results
      .filter((r): r is PromiseFulfilledResult<any[]> => r.status === "fulfilled")
      .flatMap((r) => r.value)
      .sort((a, b) => b.publishedAt - a.publishedAt);

    res.json(news);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "failed to fetch news" });
  }
});

// --- Agent tools ---

const PORTFOLIO_TOOLS = ["get_portfolio", "add_to_portfolio"];

const allAgentTools: Anthropic.Tool[] = [
  {
    name: "get_portfolio",
    description: "Get the user's portfolio: all holdings with entry price, current price, shares, value, P&L, and return %.",
    input_schema: { type: "object" as const, properties: {}, required: [] },
  },
  {
    name: "get_watchlist",
    description: "Get the user's watchlist with entry price, current price, and change % since added.",
    input_schema: { type: "object" as const, properties: {}, required: [] },
  },
  {
    name: "get_quote",
    description: "Get the current price and basic info for a stock ticker.",
    input_schema: {
      type: "object" as const,
      properties: { ticker: { type: "string", description: "Stock ticker symbol, e.g. AAPL" } },
      required: ["ticker"],
    },
  },
  {
    name: "get_metrics",
    description: "Get key financial metrics for a stock: P/E, EPS, market cap, 52-week range, beta, dividend yield, revenue, margins, and more.",
    input_schema: {
      type: "object" as const,
      properties: { ticker: { type: "string", description: "Stock ticker symbol, e.g. AAPL" } },
      required: ["ticker"],
    },
  },
  {
    name: "search_stocks",
    description: "Search for stocks by company name or ticker. Returns matching symbols and names.",
    input_schema: {
      type: "object" as const,
      properties: { query: { type: "string", description: "Company name or ticker to search for" } },
      required: ["query"],
    },
  },
  {
    name: "add_to_watchlist",
    description: "Add a stock to the user's watchlist at its current price.",
    input_schema: {
      type: "object" as const,
      properties: { ticker: { type: "string", description: "Stock ticker symbol, e.g. ASML" } },
      required: ["ticker"],
    },
  },
  {
    name: "add_to_portfolio",
    description: "Add a stock holding to the user's portfolio. Call get_portfolio first if you need to know available portfolio names. If the user only has one portfolio, use that without asking.",
    input_schema: {
      type: "object" as const,
      properties: {
        ticker: { type: "string", description: "Stock ticker symbol" },
        portfolio_name: { type: "string", description: "Name of the portfolio to add to" },
        shares: { type: "number", description: "Number of shares purchased" },
        entry_price: { type: "number", description: "Price per share at time of purchase" },
      },
      required: ["ticker", "portfolio_name", "shares", "entry_price"],
    },
  },
];

const agentTools = allAgentTools.filter((tool) => PORTFOLIOS_ENABLED || !PORTFOLIO_TOOLS.includes(tool.name));

const round2 = (value: number | null) => (value === null ? null : +value.toFixed(2));

async function fetchQuoteMap(tickers: string[]): Promise<Record<string, number | null>> {
  if (!tickers.length) return {};
  const results = await Promise.all(
    tickers.map(async (ticker) => {
      try {
        const s = await yf.quoteSummary(ticker, { modules: ["price"] });
        return [ticker, validPrice(s.price?.regularMarketPrice)] as [string, number | null];
      } catch {
        return [ticker, null] as [string, number | null];
      }
    })
  );
  return Object.fromEntries(results);
}

async function toolGetPortfolio(accessToken: string) {
  const sb = makeSupabaseClient(accessToken);

  const { data: portfolios } = await sb.from("portfolios").select("id, name");
  if (!portfolios?.length) return { portfolios: [] };

  const { data: stocks } = await sb
    .from("stocks")
    .select("*")
    .in("portfolio_id", portfolios.map((p: any) => p.id));

  const tickers = [...new Set((stocks ?? []).map((s: any) => s.ticker))] as string[];
  const quoteMap = await fetchQuoteMap(tickers);

  return {
    portfolios: portfolios.map((p: any) => ({
      name: p.name,
      holdings: (stocks ?? [])
        .filter((s: any) => s.portfolio_id === p.id)
        .map((s: any) => {
          const current = quoteMap[s.ticker] ?? null;
          const returnPct = percentChange(s.initial_price, current);
          return {
            ticker: s.ticker,
            name: s.name,
            shares: s.shares,
            entryPrice: s.initial_price,
            currentPrice: round2(current),
            value: current === null ? null : round2(current * s.shares),
            pnl: current === null ? null : round2((current - s.initial_price) * s.shares),
            returnPct: round2(returnPct),
          };
        }),
    })),
  };
}

async function toolGetWatchlist(accessToken: string) {
  const sb = makeSupabaseClient(accessToken);

  const { data: entries } = await sb.from("watchlist").select("*").order("date_added", { ascending: false });
  if (!entries?.length) return { watchlist: [] };

  const tickers = [...new Set(entries.map((e: any) => e.ticker))] as string[];
  const quoteMap = await fetchQuoteMap(tickers);

  return {
    watchlist: entries.map((e: any) => {
      const current = quoteMap[e.ticker] ?? null;
      return {
        ticker: e.ticker,
        name: e.name,
        entryPrice: e.price_at_entry,
        currentPrice: round2(current),
        changePct: round2(percentChange(e.price_at_entry, current)),
        dateAdded: e.date_added,
      };
    }),
  };
}

async function toolGetQuote(ticker: string) {
  const s = await yf.quoteSummary(ticker, { modules: ["price"] });
  return {
    ticker,
    name: s.price?.longName ?? ticker,
    currentPrice: validPrice(s.price?.regularMarketPrice),
    change: s.price?.regularMarketChange ?? 0,
    changePct: s.price?.regularMarketChangePercent ?? 0,
  };
}

async function toolGetMetrics(ticker: string) {
  const summary = await yf.quoteSummary(ticker, {
    modules: ["summaryDetail", "defaultKeyStatistics", "financialData", "price"],
  });
  const sd = summary.summaryDetail;
  const ks = summary.defaultKeyStatistics;
  const fd = summary.financialData;
  const pr = summary.price;
  return {
    ticker,
    name: pr?.longName ?? ticker,
    marketCap: pr?.marketCap ?? sd?.marketCap ?? null,
    trailingPE: sd?.trailingPE ?? null,
    forwardPE: sd?.forwardPE ?? null,
    eps: ks?.trailingEps ?? null,
    priceToBook: ks?.priceToBook ?? null,
    beta: sd?.beta ?? null,
    dividendYield: sd?.dividendYield ?? null,
    fiftyTwoWeekHigh: sd?.fiftyTwoWeekHigh ?? null,
    fiftyTwoWeekLow: sd?.fiftyTwoWeekLow ?? null,
    revenue: fd?.totalRevenue ?? null,
    profitMargin: fd?.profitMargins ?? null,
    returnOnEquity: fd?.returnOnEquity ?? null,
    debtToEquity: fd?.debtToEquity ?? null,
  };
}

async function toolSearchStocks(query: string) {
  const results = await yf.search(query, {}, { validateResult: false }) as any;
  const matches = results.quotes
    ?.filter((q: any) => q.symbol && q.shortname)
    .slice(0, 8)
    .map((q: any) => ({ ticker: q.symbol, name: q.shortname, exchange: q.exchange })) ?? [];
  return { results: matches };
}

async function toolAddToWatchlist(accessToken: string, ticker: string) {
  const sb = makeSupabaseClient(accessToken);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { success: false, error: "Not authenticated" };

  const symbol = ticker.trim().toUpperCase();
  const { data: existing, error: lookupError } = await sb
    .from("watchlist")
    .select("id")
    .eq("user_id", user.id)
    .eq("ticker", symbol)
    .limit(1);
  if (lookupError) return { success: false, error: lookupError.message };
  if (existing.length) return { success: false, error: `${symbol} is already on the watchlist.` };

  const quote = await toolGetQuote(symbol);
  if (quote.currentPrice === null) return { success: false, error: `Could not get a price for ${symbol}, so it was not added.` };

  const { error } = await sb.from("watchlist").insert({
    user_id: user.id,
    ticker: symbol,
    name: quote.name,
    price_at_entry: quote.currentPrice,
    date_added: new Date().toISOString().slice(0, 10),
  });

  if (error) return { success: false, error: error.message };
  return { success: true, ticker: symbol, addedAt: quote.currentPrice };
}

async function toolAddToPortfolio(accessToken: string, ticker: string, portfolioName: string, shares: number, entryPrice: number) {
  const sb = makeSupabaseClient(accessToken);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { success: false, error: "Not authenticated" };

  const { data: portfolios } = await sb.from("portfolios").select("id, name");
  const portfolio = portfolios?.find((p: any) => p.name.toLowerCase() === portfolioName.toLowerCase()) ?? portfolios?.[0];
  if (!portfolio) return { success: false, error: "No portfolio found. Ask the user to create one first." };

  const quote = await toolGetQuote(ticker.toUpperCase());

  const { error } = await sb.from("stocks").insert({
    user_id: user.id,
    portfolio_id: portfolio.id,
    ticker: ticker.toUpperCase(),
    name: quote.name,
    shares,
    initial_price: entryPrice,
  });

  if (error) return { success: false, error: error.message };
  return { success: true, ticker: ticker.toUpperCase(), portfolio: portfolio.name, shares, entryPrice };
}

// --- Agent endpoint ---

app.post("/api/agent", requireUser, async (req, res) => {
  try {
    const { messages } = (req.body ?? {}) as { messages?: Anthropic.MessageParam[] };
    const { accessToken } = getUser(res);

    if (!messages?.length) return res.status(400).json({ error: "messages required" });

    // Fetch portfolio + watchlist upfront so Benji starts context-aware
    let contextBlock = "";
    try {
      const [portfolioData, watchlistData] = await Promise.all([
        PORTFOLIOS_ENABLED ? toolGetPortfolio(accessToken) : { portfolios: [] },
        toolGetWatchlist(accessToken),
      ]);
      const portfolioLines = portfolioData.portfolios.map((p: any) => {
        const holdingLines = p.holdings.map((h: any) =>
          `  - ${h.ticker} (${h.shares} shares @ $${h.entryPrice} entry, ${h.currentPrice === null ? "current price unavailable" : `now $${h.currentPrice}, P&L $${h.pnl}, ${h.returnPct}%`})`
        ).join("\n");
        return `Portfolio: ${p.name}\n${holdingLines || "  (empty)"}`;
      }).join("\n");
      const watchlistLines = watchlistData.watchlist.map((e: any) =>
        `  - ${e.ticker} ${e.name ? `(${e.name})` : ""}: entry $${e.entryPrice}, ${e.currentPrice === null ? "current price unavailable" : `now $${e.currentPrice} (${e.changePct >= 0 ? "+" : ""}${e.changePct}%)`}`
      ).join("\n");
      contextBlock = `\n\nCurrent snapshot (as of this request):\n${PORTFOLIOS_ENABLED ? `${portfolioLines || "No portfolios."}\n\n` : ""}Watchlist:\n${watchlistLines || "  (empty)"}`;
    } catch {
      // Non-fatal — proceed without context
    }

    const access = PORTFOLIOS_ENABLED ? "portfolio and watchlist" : "watchlist";
    const SYSTEM = `You are Benji, a friendly assistant in a simple stock watchlist app. You have access to the user's ${access} via tools; use them when the user asks about those stocks. The user is not a finance professional: answer briefly in plain language, explain any jargon, and don't use Markdown formatting. You can't set up email alerts or place trades.${contextBlock}`;

    let response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: SYSTEM,
      tools: agentTools,
      messages,
    });

    // Agentic loop — keep going while Claude wants to call tools
    let currentMessages = [...messages];
    const toolsUsed: string[] = [];
    while (response.stop_reason === "tool_use") {
      const toolUseBlocks = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");

      const toolResults: Anthropic.ToolResultBlockParam[] = await Promise.all(
        toolUseBlocks.map(async (block) => {
          toolsUsed.push(block.name);
          let result: unknown;
          try {
            if (block.name === "get_portfolio") result = await toolGetPortfolio(accessToken);
            else if (block.name === "get_watchlist") result = await toolGetWatchlist(accessToken);
            else if (block.name === "get_quote") result = await toolGetQuote((block.input as any).ticker);
            else if (block.name === "get_metrics") result = await toolGetMetrics((block.input as any).ticker);
            else if (block.name === "search_stocks") result = await toolSearchStocks((block.input as any).query);
            else if (block.name === "add_to_watchlist") result = await toolAddToWatchlist(accessToken, (block.input as any).ticker);
            else if (block.name === "add_to_portfolio") result = await toolAddToPortfolio(accessToken, (block.input as any).ticker, (block.input as any).portfolio_name, (block.input as any).shares, (block.input as any).entry_price);
            else result = { error: "unknown tool" };
          } catch (e: any) {
            result = { error: e?.message ?? "tool error" };
          }
          return { type: "tool_result" as const, tool_use_id: block.id, content: JSON.stringify(result) };
        })
      );

      currentMessages = [
        ...currentMessages,
        { role: "assistant" as const, content: response.content },
        { role: "user" as const, content: toolResults },
      ];

      response = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 1024,
        system: SYSTEM,
        tools: agentTools,
        messages: currentMessages,
      });
    }

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n\n");
    res.json({ text, toolsUsed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "agent request failed" });
  }
});

if (!process.env.VERCEL && !process.env.VITEST) {
  const PORT = process.env.PORT ?? 3001;
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

export default app;
