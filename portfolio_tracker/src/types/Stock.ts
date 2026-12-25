import type { Momentum } from "./Momentum";

export interface Stock {
    id: number;
    ticker: string;
    name: string;
    description: string;
    industry?: string;
    lastPrice: number | null;
    initialPrice: number;
    shares: number;
    value: number | null;
    returnPct: number | null;
    pnl: number | null;
    currency?: string;
    momentum?: Momentum | null;
  }
