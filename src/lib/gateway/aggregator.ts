import {
  tokenPriceInfo, tokenBasicInfo, tokenAdvancedInfo,
  signalList, leaderboardList,
  tokenHot, tokenKline, newsLatest, newsSearch,
  vibeTimeline, tokenTrades,
} from "../okx-api";
import type {
  TokenBasic, TokenSentiment, TokenRisk, TokenSignal,
  TokenSnapshot, MarketScan, KlineResult, NewsResult,
} from "./types";

// ═══════════════════════════════════════════
// Token Snapshot — 代币全景
// ═══════════════════════════════════════════

export async function getTokenSnapshot(
  address: string, chain: string, include?: string,
): Promise<TokenSnapshot> {
  const includes = new Set(include?.split(",").map(s => s.trim()).filter(Boolean) || ["sentiment", "risk", "signal", "traders"]);
  const results = await Promise.allSettled([
    // name/symbol/logo
    tokenBasicInfo(address, chain),
    // price/volume/holders
    tokenPriceInfo(address, chain),
    // sentiment
    includes.has("sentiment") ? vibeTimeline(chain, address).catch(() => null) : null,
    // risk
    includes.has("risk") ? tokenAdvancedInfo(address, chain).catch(() => null) : null,
    // signal
    includes.has("signal") ? signalList(chain, 5).catch(() => null) : null,
    // trades
    includes.has("traders") ? tokenTrades(address, chain, 10).catch(() => null) : null,
  ]);

  // ── Basic (merge basic-info + price-info) ──
  const basicRaw = extractArray(results[0]); // basic-info
  const priceRaw = extractArray(results[1]); // price-info
  const b = basicRaw[0] || {};
  const p = priceRaw[0] || {};
  const basic: TokenBasic = {
    symbol: b?.tokenSymbol || "?",
    name: b?.tokenName || b?.tokenSymbol || "?",
    address,
    chain,
    price: p?.price || null,
    change24h: p?.priceChange24H || p?.priceChange24h || null,
    volume24h: p?.volume24H || p?.volume24h || null,
    holders: p?.holders || null,
    logoUrl: b?.tokenLogoUrl || null,
  };

  // ── Sentiment (index 2) ──
  let sentiment: TokenSentiment | null = null;
  const vibeData = results[2].status === "fulfilled" && (results[2].value as any)?.ok ? (results[2].value as any).data : null;
  if (vibeData) {
    const v = Array.isArray(vibeData) ? vibeData[0] : vibeData;
    sentiment = {
      score: v?.heatScore ?? null,
      trend: scoreToTrend((v?.heatScore ?? 0) as number),
      summaries: v?.events?.slice(0, 5).map((e: any) => e?.text || "") || [],
    };
  }

  // ── Risk (index 3) ──
  let risk: TokenRisk | null = null;
  const advData = results[3].status === "fulfilled" && (results[3].value as any)?.ok ? (results[3].value as any).data : null;
  if (advData) {
    const a = Array.isArray(advData) ? advData[0] : advData;
    risk = {
      level: mapRiskLevel(a?.riskControlLevel as string),
      isHoneypot: a?.isHoneypot ?? null,
      warnings: a?.tokenTags?.filter((t: string) => t?.includes("suspicious") || t?.includes("honeypot")) || [],
    };
  }

  // ── Signal (index 4) ──
  let signal: TokenSignal | null = null;
  const sigData = results[4].status === "fulfilled" && (results[4].value as any)?.ok ? (results[4].value as any).data : null;
  if (sigData) {
    const signals = Array.isArray(sigData) ? sigData : [sigData];
    const buys = signals.filter((s: any) => s?.action === "buy" || s?.direction === "buy");
    const sells = signals.filter((s: any) => s?.action === "sell" || s?.direction === "sell");
    signal = {
      smartMoneyBuys: buys.length,
      smartMoneySells: sells.length,
      lastSignal: signals[0]?.createdAt || signals[0]?.timestamp || null,
      topBuys: buys.slice(0, 3).map((s: any) => ({
        address: s?.walletAddress || s?.address || "?",
        amount: s?.amount || s?.volume || "?",
        time: s?.createdAt || s?.timestamp || "?",
      })),
    };
  }

  // ── Top Traders (index 5) ──
  let topTraders: TokenSnapshot["topTraders"] = null;
  const tradeData = results[5].status === "fulfilled" && (results[5].value as any)?.ok ? (results[5].value as any).data : null;
  if (tradeData) {
    const trades = Array.isArray(tradeData) ? tradeData : [tradeData];
    topTraders = trades.slice(0, 5).map((t: any) => ({
      address: t?.walletAddress || t?.address || "?",
      pnl: t?.pnl || "?",
      winRate: t?.winRate || "?",
    }));
  }

  return { basic, sentiment, risk, signal, topTraders };
}

// ═══════════════════════════════════════════
// Market Scan — 市场扫描
// ═══════════════════════════════════════════

export async function getMarketScan(
  chain: string, signalType?: string, limit = 20,
): Promise<MarketScan> {
  const [hotRes, sigRes, ldRes] = await Promise.allSettled([
    tokenHot(chain, "4", limit),
    signalList(chain, limit, signalType),
    leaderboardList(chain, "1", "1"),
  ]);

  return {
    hotTokens: extractArray(hotRes).map((t: any) => ({
      address: t?.tokenContractAddress || t?.address || "",
      symbol: t?.tokenSymbol || t?.symbol || "?",
      price: t?.tokenUnitPrice || t?.price || "?",
      change24h: t?.change24h ?? null,
    })),
    signals: extractArray(sigRes).map((s: any) => ({
      token: s?.tokenSymbol || s?.token || "?",
      tokenAddress: s?.tokenContractAddress || s?.address || "",
      action: s?.action || s?.direction || "buy",
      amount: s?.amount || s?.volume || "?",
      time: s?.createdAt || s?.timestamp || "?",
    })),
    leaderboard: extractArray(ldRes).map((l: any) => ({
      address: l?.walletAddress || l?.address || "?",
      pnl: l?.pnl || l?.profit || "?",
      winRate: l?.winRate || l?.winRatePercent || "?",
      totalTrades: l?.totalTrades || l?.tradeCount || 0,
    })),
    sentiment: [],
  };
}

// ═══════════════════════════════════════════
// Kline
// ═══════════════════════════════════════════

export async function getKline(
  address: string, chain: string, bar = "5m", limit = 100, after?: string, before?: string,
): Promise<KlineResult | null> {
  const res = await tokenKline(address, chain, bar, limit, after, before);
  if (!res.ok || !res.data) return null;

  const raw = extractArray({ status: "fulfilled", value: res });
  return {
    chain, address, bar,
    candles: raw.map((c: any) => ({
      time: Number(c?.[0] || c?.timestamp || 0),
      open: String(c?.[1] || c?.open || "0"),
      high: String(c?.[2] || c?.high || "0"),
      low: String(c?.[3] || c?.low || "0"),
      close: String(c?.[4] || c?.close || "0"),
      volume: String(c?.[5] || c?.volume || "0"),
    })),
  };
}

// ═══════════════════════════════════════════
// News
// ═══════════════════════════════════════════

export async function getNews(
  query?: string, tokenSymbols?: string, limit = 10, importance?: string,
): Promise<NewsResult> {
  const res = query
    ? await newsSearch(query, { limit, tokenSymbols, importance })
    : await newsLatest({ limit, tokenSymbols, importance });

  const items = extractArray({ status: "fulfilled", value: res }).map((n: any) => ({
    title: n?.title || "?",
    summary: n?.summary || n?.description || "",
    url: n?.url || n?.link || "",
    source: n?.source || n?.platform || "?",
    publishedAt: n?.publishedAt || n?.createdAt || "",
    sentiment: n?.sentiment || null,
    relatedTokens: n?.tokenSymbols?.split(",") || [],
  }));

  return { items };
}

// ── Helpers ──

function extractArray(result: PromiseSettledResult<any>): any[] {
  if (result.status !== "fulfilled") return [];
  const data = result.value?.ok ? result.value.data : null;
  if (!data) return [];
  return Array.isArray(data) ? data : [data];
}

function scoreToTrend(score: number): TokenSentiment["trend"] {
  if (score >= 70) return "bullish";
  if (score <= 30) return "bearish";
  if (score > 0) return "neutral";
  return "unknown";
}

function mapRiskLevel(level?: string): TokenRisk["level"] {
  switch (level) {
    case "1": return "low";
    case "2": return "medium";
    case "3": return "high";
    case "4": return "critical";
    default: return "unknown";
  }
}
