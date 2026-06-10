import crypto from "crypto";
import WebSocket from "ws";
import type { CliResult } from "@/types/tools";

const BASE_URL = "https://web3.okx.com";
const API_KEY = process.env.OKX_ACCESS_KEY || "";
const API_SECRET = process.env.OKX_ACCESS_SECRET || "";
const API_PASSPHRASE = process.env.OKX_ACCESS_PASSPHRASE || "";
const PROJECT_ID = process.env.OKX_PROJECT_ID || "";

// ── Auth ──

function sign(method: string, path: string, body: string, ts: string): string {
  return crypto.createHmac("sha256", API_SECRET).update(ts + method.toUpperCase() + path + body).digest("base64");
}

function authHeaders(method: string, path: string, body: string): Record<string, string> {
  const ts = new Date().toISOString();
  return {
    "OK-ACCESS-KEY": API_KEY,
    "OK-ACCESS-SIGN": sign(method, path, body, ts),
    "OK-ACCESS-TIMESTAMP": ts,
    "OK-ACCESS-PASSPHRASE": API_PASSPHRASE,
    "OK-ACCESS-PROJECT": PROJECT_ID,
  };
}

async function okxGet<T = any>(path: string): Promise<{ code: string; data: T; msg: string }> {
  const body = "";
  const res = await fetch(`${BASE_URL}${path}`, { method: "GET", headers: authHeaders("GET", path, body) });
  return res.json();
}

async function okxPost<T = any>(path: string, data: unknown): Promise<{ code: string; data: T; msg: string }> {
  const body = JSON.stringify(data);
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { ...authHeaders("POST", path, body), "Content-Type": "application/json" },
    body,
  });
  return res.json();
}

function ok<T>(data: T): CliResult<T> {
  if (Array.isArray(data)) return { ok: true, data: (data.length === 1 ? data[0] : data) as any };
  return { ok: true, data };
}

function fail(msg: string): CliResult { return { ok: false, error: msg }; }

// ── Chain ID ──

export const CHAIN_TO_ID: Record<string, string> = {
  ethereum: "1", eth: "1",
  solana: "501", sol: "501",
  base: "8453",
  bsc: "56", bnb: "56",
  arbitrum: "42161", arb: "42161",
  polygon: "137", matic: "137",
  xlayer: "196",
};

export function chainToId(chain: string): string {
  return CHAIN_TO_ID[chain.toLowerCase().trim()] || "8453";
}

// ── Market Data APIs ──

/** Get current token price */
export async function tokenPrice(address: string, chain: string): Promise<CliResult> {
  try {
    const res = await okxPost("/api/v6/dex/market/price", [
      { chainIndex: chainToId(chain), tokenContractAddress: address },
    ]);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "价格查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get token price-info (market cap, liquidity, holders, 24h change) */
export async function tokenPriceInfo(address: string, chain: string): Promise<CliResult> {
  try {
    const res = await okxPost("/api/v6/dex/market/price-info", [
      { chainIndex: chainToId(chain), tokenContractAddress: address },
    ]);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币信息查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get K-line / candlestick data */
export async function tokenKline(address: string, chain: string, bar = "5m", limit = 100, after?: string, before?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address, bar, limit: String(limit) });
    if (after) params.set("after", after);
    if (before) params.set("before", before);
    const res = await okxGet(`/api/v6/dex/market/candles?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "K线查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Search tokens by name/symbol/address */
export async function tokenSearch(query: string, chains?: string, limit = 20, cursor?: string): Promise<CliResult> {
  try {
    const chainParam = chains ? chains.split(",").map(c => chainToId(c.trim())).join(",") : "1,501";
    const params = new URLSearchParams({ chains: chainParam, search: query, limit: String(limit) });
    if (cursor) params.set("cursor", cursor);
    const res = await okxGet(`/api/v6/dex/market/token/search?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币搜索失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get hot/trending tokens */
export async function tokenHot(chain?: string, rankingType = "4", limit = 20): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ rankingType, limit: String(limit) });
    if (chain) params.set("chainIndex", chainToId(chain));
    const res = await okxGet(`/api/v6/dex/market/token/hot-token?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "热门代币查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get smart money / KOL / whale buy signals */
export async function signalList(chain?: string, limit = 20, walletType?: string): Promise<CliResult> {
  try {
    const body: Record<string, string> = { limit: String(limit) };
    if (chain) body.chainIndex = chainToId(chain);
    if (walletType) body.walletType = walletType;
    const res = await okxPost("/api/v6/dex/market/signal/list", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "信号查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get leaderboard (top traders by PnL, win rate, etc.) */
export async function leaderboardList(chain: string, timeFrame = "1", sortBy = "1", walletType?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), timeFrame, sortBy });
    if (walletType) params.set("walletType", walletType);
    const res = await okxGet(`/api/v6/dex/market/leaderboard/list?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "排行榜查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get recent trades for a token */
export async function tokenTrades(address: string, chain: string, limit = 100, tagFilter?: string, walletAddressFilter?: string, after?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address, limit: String(limit) });
    if (tagFilter) params.set("tagFilter", tagFilter);
    if (walletAddressFilter) params.set("walletAddressFilter", walletAddressFilter);
    if (after) params.set("after", after);
    const res = await okxGet(`/api/v6/dex/market/trades?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易记录查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get token advanced info (risk level, dev data, holder concentration) */
export async function tokenAdvancedInfo(address: string, chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    const res = await okxGet(`/api/v6/dex/market/token/advanced-info?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币高级信息查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get meme/pump tokens with filters */
export async function memeTokens(options: {
  chain: string; stage: string; sort?: string; order?: string; limit?: number;
  walletAddress?: string; protocolIdList?: string; quoteTokenAddressList?: string;
  minTop10HoldingsPercent?: string; maxTop10HoldingsPercent?: string;
  minDevHoldingsPercent?: string; maxDevHoldingsPercent?: string;
  minMarketCapUsd?: string; maxMarketCapUsd?: string;
  minVolumeUsd?: string; maxVolumeUsd?: string;
  minHolders?: string; maxHolders?: string;
  minTokenAge?: string; maxTokenAge?: string;
  minBondingPercent?: string; maxBondingPercent?: string;
  keywordsInclude?: string; keywordsExclude?: string;
  communityTakeover?: boolean; liveOnPumpFun?: boolean;
  hasAtLeastOneSocialLink?: boolean; hasX?: boolean; hasTelegram?: boolean; hasWebsite?: boolean;
  devSellAll?: boolean; devStillHolding?: boolean;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({
      chainIndex: chainToId(options.chain),
      stage: options.stage,
      limit: String(options.limit || 20),
    });
    if (options.sort) params.set("sort", options.sort);
    if (options.order) params.set("order", options.order);
    if (options.walletAddress) params.set("walletAddress", options.walletAddress);
    if (options.protocolIdList) params.set("protocolIdList", options.protocolIdList);
    if (options.quoteTokenAddressList) params.set("quoteTokenAddressList", options.quoteTokenAddressList);
    if (options.minMarketCapUsd) params.set("minMarketCapUsd", options.minMarketCapUsd);
    if (options.maxMarketCapUsd) params.set("maxMarketCapUsd", options.maxMarketCapUsd);
    if (options.minVolumeUsd) params.set("minVolumeUsd", options.minVolumeUsd);
    if (options.maxVolumeUsd) params.set("maxVolumeUsd", options.maxVolumeUsd);
    if (options.minHolders) params.set("minHolders", options.minHolders);
    if (options.maxHolders) params.set("maxHolders", options.maxHolders);
    if (options.minTokenAge) params.set("minTokenAge", options.minTokenAge);
    if (options.maxTokenAge) params.set("maxTokenAge", options.maxTokenAge);
    if (options.minTop10HoldingsPercent) params.set("minTop10HoldingsPercent", options.minTop10HoldingsPercent);
    if (options.maxTop10HoldingsPercent) params.set("maxTop10HoldingsPercent", options.maxTop10HoldingsPercent);
    if (options.minDevHoldingsPercent) params.set("minDevHoldingsPercent", options.minDevHoldingsPercent);
    if (options.maxDevHoldingsPercent) params.set("maxDevHoldingsPercent", options.maxDevHoldingsPercent);
    if (options.minBondingPercent) params.set("minBondingPercent", options.minBondingPercent);
    if (options.maxBondingPercent) params.set("maxBondingPercent", options.maxBondingPercent);
    if (options.keywordsInclude) params.set("keywordsInclude", options.keywordsInclude);
    if (options.keywordsExclude) params.set("keywordsExclude", options.keywordsExclude);
    if (options.communityTakeover !== undefined) params.set("communityTakeover", String(options.communityTakeover));
    if (options.liveOnPumpFun !== undefined) params.set("liveOnPumpFun", String(options.liveOnPumpFun));
    if (options.hasAtLeastOneSocialLink !== undefined) params.set("hasAtLeastOneSocialLink", String(options.hasAtLeastOneSocialLink));
    if (options.hasX !== undefined) params.set("hasX", String(options.hasX));
    if (options.hasTelegram !== undefined) params.set("hasTelegram", String(options.hasTelegram));
    if (options.hasWebsite !== undefined) params.set("hasWebsite", String(options.hasWebsite));
    if (options.devSellAll !== undefined) params.set("devSellAll", String(options.devSellAll));
    if (options.devStillHolding !== undefined) params.set("devStillHolding", String(options.devStillHolding));
    const res = await okxGet(`/api/v6/dex/market/memepump/tokenList?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Meme代币查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get market sentiment ranking */
export async function sentimentRanking(timeFrame?: string, sortBy?: string, limit?: number): Promise<CliResult> {
  try {
    const params = new URLSearchParams();
    if (timeFrame) params.set("timeFrame", timeFrame);
    if (sortBy) params.set("sortBy", sortBy);
    params.set("limit", String(limit || 10));
    const res = await okxGet(`/api/v6/dex/market/social/sentiment/ranking?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "情绪排行查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get latest crypto news */
export async function newsLatest(options?: {
  tokenSymbols?: string; begin?: string; end?: string;
  importance?: string; platform?: string; limit?: number;
  cursor?: string; detailLevel?: string; language?: string;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams();
    params.set("limit", String(options?.limit || 10));
    if (options?.tokenSymbols) params.set("tokenSymbols", options.tokenSymbols);
    if (options?.begin) params.set("begin", options.begin);
    if (options?.end) params.set("end", options.end);
    if (options?.importance) params.set("importance", options.importance);
    if (options?.platform) params.set("platform", options.platform);
    if (options?.cursor) params.set("cursor", options.cursor);
    if (options?.detailLevel) params.set("detailLevel", options.detailLevel);
    if (options?.language) params.set("language", options.language);
    const res = await okxGet(`/api/v6/dex/market/social/news/latest?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "新闻查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Search crypto news by keyword */
export async function newsSearch(keyword: string, options?: {
  sortBy?: string; sentiment?: string; importance?: string;
  platform?: string; tokenSymbols?: string; begin?: string; end?: string;
  detailLevel?: string; limit?: number; cursor?: string; language?: string;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ keyword, limit: String(options?.limit || 10) });
    if (options?.sortBy) params.set("sortBy", options.sortBy);
    if (options?.sentiment) params.set("sentiment", options.sentiment);
    if (options?.importance) params.set("importance", options.importance);
    if (options?.platform) params.set("platform", options.platform);
    if (options?.tokenSymbols) params.set("tokenSymbols", options.tokenSymbols);
    if (options?.begin) params.set("begin", options.begin);
    if (options?.end) params.set("end", options.end);
    if (options?.detailLevel) params.set("detailLevel", options.detailLevel);
    if (options?.cursor) params.set("cursor", options.cursor);
    if (options?.language) params.set("language", options.language);
    const res = await okxGet(`/api/v6/dex/market/social/news/search?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "新闻搜索失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get news by token symbols */
export async function newsBySymbol(tokenSymbols: string, options?: {
  sortBy?: string; sentiment?: string; importance?: string;
  platform?: string; limit?: number; cursor?: string;
  detailLevel?: string; begin?: string; end?: string; language?: string;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ tokenSymbols, limit: String(options?.limit || 10) });
    if (options?.sortBy) params.set("sortBy", options.sortBy);
    if (options?.sentiment) params.set("sentiment", options.sentiment);
    if (options?.importance) params.set("importance", options.importance);
    if (options?.platform) params.set("platform", options.platform);
    if (options?.cursor) params.set("cursor", options.cursor);
    if (options?.detailLevel) params.set("detailLevel", options.detailLevel);
    if (options?.begin) params.set("begin", options.begin);
    if (options?.end) params.set("end", options.end);
    if (options?.language) params.set("language", options.language);
    const res = await okxGet(`/api/v6/dex/market/social/news/by-symbol?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币新闻查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get news article detail by ID */
export async function newsDetail(articleId: string, language?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ articleId });
    if (language) params.set("language", language);
    const res = await okxGet(`/api/v6/dex/market/social/news/detail?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "新闻详情查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get available news platforms */
export async function newsPlatforms(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/market/social/news/platforms");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "新闻平台查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get latest tracker activities */
export async function trackerActivities(options: {
  trackerType: string; walletAddress?: string; tradeType?: string;
  chainIndex?: string; minVolume?: string; maxVolume?: string;
  minHolders?: string; minMarketCap?: string; maxMarketCap?: string;
  minLiquidity?: string; maxLiquidity?: string;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ trackerType: options.trackerType });
    if (options.walletAddress) params.set("walletAddress", options.walletAddress);
    if (options.tradeType) params.set("tradeType", options.tradeType);
    if (options.chainIndex) params.set("chainIndex", options.chainIndex);
    if (options.minVolume) params.set("minVolume", options.minVolume);
    if (options.maxVolume) params.set("maxVolume", options.maxVolume);
    if (options.minHolders) params.set("minHolders", options.minHolders);
    if (options.minMarketCap) params.set("minMarketCap", options.minMarketCap);
    if (options.maxMarketCap) params.set("maxMarketCap", options.maxMarketCap);
    if (options.minLiquidity) params.set("minLiquidity", options.minLiquidity);
    if (options.maxLiquidity) params.set("maxLiquidity", options.maxLiquidity);
    const res = await okxGet(`/api/v6/dex/market/address-tracker/trades?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "地址追踪查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Signal ──

/** Get supported chains for signals */
export async function signalSupportedChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/market/signal/supported/chain");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "信号支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Token Deep Data ──

/** Get token basic metadata */
export async function tokenBasicInfo(address: string, chain: string): Promise<CliResult> {
  try {
    const res = await okxPost("/api/v6/dex/market/token/basic-info", [
      { chainIndex: chainToId(chain), tokenContractAddress: address },
    ]);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币基础信息查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get token holder distribution */
export async function tokenHolders(address: string, chain: string, tagFilter?: string, limit = 20): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address, limit: String(limit) });
    if (tagFilter) params.set("tagFilter", tagFilter);
    const res = await okxGet(`/api/v6/dex/market/token/holder?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "持仓分布查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get token top liquidity pools */
export async function tokenTopLiquidity(address: string, chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    const res = await okxGet(`/api/v6/dex/market/token/top-liquidity?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "流动性池查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get top profit addresses for a token */
export async function tokenTopTrader(address: string, chain: string, tagFilter?: string, limit = 20): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address, limit: String(limit) });
    if (tagFilter) params.set("tagFilter", tagFilter);
    const res = await okxGet(`/api/v6/dex/market/token/top-trader?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "盈利地址查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Token Cluster (holder concentration analysis) ──

/** Get token holder cluster overview (rug pull risk, new wallet %, etc.) */
export async function tokenClusterOverview(address: string, chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    const res = await okxGet(`/api/v6/dex/market/token/cluster/overview?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "持仓集群查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get token cluster top holders detail */
export async function tokenClusterTopHolders(address: string, chain: string, rangeFilter = "3"): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address, rangeFilter });
    const res = await okxGet(`/api/v6/dex/market/token/cluster/top-holders?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "集群持仓详情查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get token cluster list */
export async function tokenClusterList(address: string, chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    const res = await okxGet(`/api/v6/dex/market/token/cluster/list?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "集群列表查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Meme / Pump ──

/** Get meme token details */
export async function memeTokenDetails(address: string, chain = "501", walletAddress?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    if (walletAddress) params.set("walletAddress", walletAddress);
    const res = await okxGet(`/api/v6/dex/market/memepump/tokenDetails?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Meme代币详情查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get meme token dev info (dev wallet, rug history) */
export async function memeDevInfo(address: string, chain = "501"): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    const res = await okxGet(`/api/v6/dex/market/memepump/tokenDevInfo?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Meme开发者信息查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Social / Sentiment ──

/** Get sentiment for token symbols (up to 20, comma-separated) */
export async function sentimentBySymbol(tokenSymbols: string, timeFrame?: string, trendPoints?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ tokenSymbols });
    if (timeFrame) params.set("timeFrame", timeFrame);
    if (trendPoints) params.set("trendPoints", trendPoints);
    const res = await okxGet(`/api/v6/dex/market/social/sentiment/symbol?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币情绪查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get token Vibe timeline (heat score + KOL activity) */
export async function vibeTimeline(chain: string, tokenAddress: string, timeFrame?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenAddress });
    if (timeFrame) params.set("timeFrame", timeFrame);
    const res = await okxGet(`/api/v6/dex/market/social/vibe/timeline?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Vibe时间线查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get top KOLs discussing a token */
export async function vibeTopKols(chain: string, tokenAddress: string, sortBy?: string, timeFrame?: string, limit?: number): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenAddress, limit: String(limit || 20) });
    if (sortBy) params.set("sortBy", sortBy);
    if (timeFrame) params.set("timeFrame", timeFrame);
    const res = await okxGet(`/api/v6/dex/market/social/vibe/top-kols?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "KOL排行查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Portfolio (wallet analysis) ──

/** Get portfolio overview for a wallet */
export async function portfolioOverview(walletAddress: string, chain: string, timeFrame = "1"): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), walletAddress, timeFrame });
    const res = await okxGet(`/api/v6/dex/market/portfolio/overview?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "钱包概览查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get DEX trade history for a wallet */
export async function portfolioDexHistory(walletAddress: string, chain: string, begin: string, end: string, options?: {
  tokenContractAddress?: string; type?: string; cursor?: string; limit?: number;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), walletAddress, begin, end, limit: String(options?.limit || 50) });
    if (options?.tokenContractAddress) params.set("tokenContractAddress", options.tokenContractAddress);
    if (options?.type) params.set("type", options.type);
    if (options?.cursor) params.set("cursor", options.cursor);
    const res = await okxGet(`/api/v6/dex/market/portfolio/dex-history?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "钱包交易历史查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get recent PnL for a wallet */
export async function portfolioRecentPnl(walletAddress: string, chain: string, limit = 50, cursor?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), walletAddress, limit: String(limit) });
    if (cursor) params.set("cursor", cursor);
    const res = await okxGet(`/api/v6/dex/market/portfolio/recent-pnl?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "钱包盈亏查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get PnL for a specific token in wallet */
export async function portfolioTokenPnl(walletAddress: string, chain: string, tokenContractAddress: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), walletAddress, tokenContractAddress });
    const res = await okxGet(`/api/v6/dex/market/portfolio/token/latest-pnl?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币盈亏查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get supported chains for portfolio */
export async function portfolioSupportedChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/market/portfolio/supported/chain");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "钱包支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Leaderboard ──

/** Get supported chains for leaderboard */
export async function leaderboardSupportedChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/market/leaderboard/supported/chain");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "排行榜支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get supported chains for meme/pump tokens */
export async function memeSupportedChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/market/memepump/supported/chainsProtocol");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Meme支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get historical K-line (completed candles only) */
export async function tokenHistoricalKline(address: string, chain: string, bar = "1D", limit = 100, after?: string, before?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address, bar, limit: String(limit) });
    if (after) params.set("after", after);
    if (before) params.set("before", before);
    const res = await okxGet(`/api/v6/dex/market/historical-candles?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "历史K线查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get supported chains for market price/kline data */
export async function marketSupportedChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/market/supported/chain");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "行情支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Balance ──

/** Get supported chains for balance API */
export async function balanceSupportedChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/balance/supported/chain");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "余额支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get total portfolio value for a wallet (tokens + DeFi) */
export async function balanceTotalValue(address: string, chains: string, assetType?: string, excludeRiskToken?: boolean): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ address, chains });
    if (assetType) params.set("assetType", assetType);
    if (excludeRiskToken !== undefined) params.set("excludeRiskToken", String(excludeRiskToken));
    const res = await okxGet(`/api/v6/dex/balance/total-value-by-address?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "总估值查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get all token balances for a wallet across chains */
export async function balanceTokenBalances(address: string, chains: string, excludeRiskToken?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ address, chains });
    if (excludeRiskToken !== undefined) params.set("excludeRiskToken", excludeRiskToken);
    const res = await okxGet(`/api/v6/dex/balance/all-token-balances-by-address?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "资产明细查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get specific token balances for a wallet */
export async function balanceSpecificTokens(
  address: string,
  tokens: Array<{ chainIndex: string; tokenContractAddress: string }>,
  excludeRiskToken?: string,
): Promise<CliResult> {
  try {
    const body: Record<string, unknown> = { address, tokenContractAddresses: tokens };
    if (excludeRiskToken !== undefined) body.excludeRiskToken = excludeRiskToken;
    const res = await okxPost("/api/v6/dex/balance/token-balances-by-address", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币余额查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Index Price ──

/** Get supported chains for index price */
export async function indexPriceChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/index/supported/chain");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "指数价格链查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get current index price for a token */
export async function indexPrice(address: string, chain: string): Promise<CliResult> {
  try {
    const res = await okxPost("/api/v6/dex/index/current-price", [
      { chainIndex: chainToId(chain), tokenContractAddress: address },
    ]);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "指数价格查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get historical index price */
export async function indexPriceHistory(address: string, chain: string, period = "1d", limit = 50, begin?: string, end?: string, cursor?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address, period, limit: String(limit) });
    if (begin) params.set("begin", begin);
    if (end) params.set("end", end);
    if (cursor) params.set("cursor", cursor);
    const res = await okxGet(`/api/v6/dex/index/historical-price?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "历史指数价格查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Transaction History ──

/** Get on-chain transaction history for a wallet address */
export async function transactionsByAddress(
  address: string,
  chains: string,
  tokenContractAddress?: string,
  limit = 20,
  begin?: string,
  end?: string,
  cursor?: string,
): Promise<CliResult> {
  try {
    const chainIds = chains.split(",").map(c => chainToId(c.trim()) || c).join(",");
    const params = new URLSearchParams({ address, chains: chainIds, limit: String(limit) });
    if (tokenContractAddress) params.set("tokenContractAddress", tokenContractAddress);
    if (begin) params.set("begin", begin);
    if (end) params.set("end", end);
    if (cursor) params.set("cursor", cursor);
    const res = await okxGet(`/api/v6/dex/post-transaction/transactions-by-address?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易历史查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get transaction detail by txHash */
export async function transactionDetail(chain: string, txHash: string, itype?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), txHash });
    if (itype) params.set("itype", itype);
    const res = await okxGet(`/api/v6/dex/post-transaction/transaction-detail-by-txhash?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易详情查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get similar tokens for a meme token */
export async function memeSimilarToken(address: string, chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    const res = await okxGet(`/api/v6/dex/market/memepump/similarToken?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "相似代币查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get bundle/sniping data for a meme token */
export async function memeBundleInfo(address: string, chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    const res = await okxGet(`/api/v6/dex/market/memepump/tokenBundleInfo?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "打包交易查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get aped wallet data for a meme token (who else is in the same trade) */
export async function memeApedWallet(address: string, chain: string, walletAddress?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), tokenContractAddress: address });
    if (walletAddress) params.set("walletAddress", walletAddress);
    const res = await okxGet(`/api/v6/dex/market/memepump/apedWallet?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "同车钱包查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ── Aggregator / Swap ──

/** Get supported chains for the DEX aggregator */
export async function aggregatorSupportedChains(chainIndex?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams();
    if (chainIndex) params.set("chainIndex", chainIndex);
    const qs = params.toString();
    const path = `/api/v6/dex/aggregator/supported/chain${qs ? "?" + qs : ""}`;
    const res = await okxGet(path);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "聚合器支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get all tokens supported by the DEX aggregator for a chain */
export async function aggregatorAllTokens(chain: string, search?: string, limit = 50, cursor?: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), limit: String(limit) });
    if (search) params.set("search", search);
    if (cursor) params.set("cursor", cursor);
    const res = await okxGet(`/api/v6/dex/aggregator/all-tokens?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "代币列表查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get optimal price quote via DEX aggregator. Supports both classic DEX and intent-based routing (mode=intent/auto). */
export async function aggregatorQuote(options: {
  chain: string; amount: string; fromTokenAddress: string; toTokenAddress: string;
  swapMode?: "exactIn" | "exactOut";          // default exactIn
  mode?: "dex" | "intent" | "auto";           // routing mode, default dex. intent/auto for solver-based off-chain matching
  userWalletAddress?: string;                  // required when mode=intent/auto
  expiration?: string;                         // intent order expiration in seconds, default 180, max 300
  slippagePercent?: string;                    // required when mode=intent/auto
  swapReceiverAddress?: string;                // recipient of output token
  dexIds?: string;                             // comma-separated, limit DEX
  excludeDexIds?: string;                      // comma-separated, exclude DEX
  forJitoBundle?: boolean;                     // Solana Jito compatibility
  excludePoolAddresses?: string;               // comma-separated pool addresses to exclude (max 20)
  directRoute?: boolean;                       // Solana: single pool only
  singleRouteOnly?: boolean;                   // single route, no parallel splitting
  singlePoolPerHop?: boolean;                  // single pool per hop
  assetAwareRouting?: boolean;                 // U-U / U-Native asset-aware routing
  priceImpactProtectionPercent?: string;       // 0-100, default 90 (100 = disabled)
  feePercent?: string;                         // referral fee percentage
  fromTokenReferrerWalletAddress?: string;
  toTokenReferrerWalletAddress?: string;
  disableRFQ?: boolean;                        // disable RFQ liquidity sources
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({
      chainIndex: chainToId(options.chain),
      amount: options.amount,
      swapMode: options.swapMode || "exactIn",
      fromTokenAddress: options.fromTokenAddress,
      toTokenAddress: options.toTokenAddress,
    });
    if (options.mode) params.set("mode", options.mode);
    if (options.userWalletAddress) params.set("userWalletAddress", options.userWalletAddress);
    if (options.expiration) params.set("expiration", options.expiration);
    if (options.slippagePercent) params.set("slippagePercent", options.slippagePercent);
    if (options.swapReceiverAddress) params.set("swapReceiverAddress", options.swapReceiverAddress);
    if (options.dexIds) params.set("dexIds", options.dexIds);
    if (options.excludeDexIds) params.set("excludeDexIds", options.excludeDexIds);
    if (options.forJitoBundle !== undefined) params.set("forJitoBundle", String(options.forJitoBundle));
    if (options.excludePoolAddresses) params.set("excludePoolAddresses", options.excludePoolAddresses);
    if (options.directRoute !== undefined) params.set("directRoute", String(options.directRoute));
    if (options.singleRouteOnly !== undefined) params.set("singleRouteOnly", String(options.singleRouteOnly));
    if (options.singlePoolPerHop !== undefined) params.set("singlePoolPerHop", String(options.singlePoolPerHop));
    if (options.assetAwareRouting !== undefined) params.set("assetAwareRouting", String(options.assetAwareRouting));
    if (options.priceImpactProtectionPercent) params.set("priceImpactProtectionPercent", options.priceImpactProtectionPercent);
    if (options.feePercent) params.set("feePercent", options.feePercent);
    if (options.fromTokenReferrerWalletAddress) params.set("fromTokenReferrerWalletAddress", options.fromTokenReferrerWalletAddress);
    if (options.toTokenReferrerWalletAddress) params.set("toTokenReferrerWalletAddress", options.toTokenReferrerWalletAddress);
    if (options.disableRFQ !== undefined) params.set("disableRFQ", String(options.disableRFQ));
    const res = await okxGet(`/api/v6/dex/aggregator/quote?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "询价失败");
  } catch (e: any) { return fail(e.message); }
}

// ═══════════════════════════════════════════
// Intent Trade API (意图交易)
// ═══════════════════════════════════════════

/** Create an intent order. Requires prior quote with mode=intent/auto and EIP-712 signature over signData. */
export async function intentCreateOrder(options: {
  chain: string; fromTokenAddress: string; toTokenAddress: string;
  fromTokenAmount: string; toTokenAmount: string;
  userWalletAddress: string; validTo: number;
  quoteId: string; appData: string; signature: string;
  swapReceiverAddress?: string;
  commissionInfos?: Array<{
    feePercent: string; referrerWalletAddress: string; flag: string;
  }>;
}): Promise<CliResult> {
  try {
    const body: Record<string, unknown> = {
      chainIndex: chainToId(options.chain),
      fromTokenAddress: options.fromTokenAddress,
      toTokenAddress: options.toTokenAddress,
      fromTokenAmount: options.fromTokenAmount,
      toTokenAmount: options.toTokenAmount,
      userWalletAddress: options.userWalletAddress,
      validTo: options.validTo,
      quoteId: options.quoteId,
      appData: options.appData,
      signature: options.signature,
    };
    if (options.swapReceiverAddress) body.swapReceiverAddress = options.swapReceiverAddress;
    if (options.commissionInfos) body.commissionInfos = options.commissionInfos;
    const res = await okxPost("/api/v6/dex/aggregator/intent/create-order", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "意图订单创建失败");
  } catch (e: any) { return fail(e.message); }
}

/** Query intent order history. Either userWalletAddress or orderUid is required. */
export async function intentOrderList(options: {
  userWalletAddress?: string; orderUid?: string;
  cursor?: string; limit?: number;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams();
    if (options.userWalletAddress) params.set("userWalletAddress", options.userWalletAddress);
    if (options.orderUid) params.set("orderUid", options.orderUid);
    if (options.cursor) params.set("cursor", options.cursor);
    params.set("limit", String(options.limit || 100));
    const res = await okxGet(`/api/v6/dex/aggregator/intent/order-list?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "意图订单列表查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Query a single intent order's current status. */
export async function intentOrderStatus(orderUid: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ orderUid });
    const res = await okxGet(`/api/v6/dex/aggregator/intent/order-status?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "意图订单状态查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get EIP-712 sign data required to cancel an intent order. Sign the returned signData, then submit to cancel-order. */
export async function intentCancelSignData(options: {
  userWalletAddress: string; orderUid: string;
}): Promise<CliResult> {
  try {
    const body = {
      userWalletAddress: options.userWalletAddress,
      orderUid: options.orderUid,
    };
    const res = await okxPost("/api/v6/dex/aggregator/intent/cancel-signdata", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "取消签名数据获取失败");
  } catch (e: any) { return fail(e.message); }
}

/** Cancel an intent order. Requires prior EIP-712 signature over signData from cancel-signdata. */
export async function intentCancelOrder(options: {
  userWalletAddress: string; orderUid: string; signature: string;
}): Promise<CliResult> {
  try {
    const body = {
      userWalletAddress: options.userWalletAddress,
      orderUid: options.orderUid,
      signature: options.signature,
    };
    const res = await okxPost("/api/v6/dex/aggregator/intent/cancel-order", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "意图订单取消失败");
  } catch (e: any) { return fail(e.message); }
}

/** Query auction result by auctionId or txHash. At least one is required. */
export async function intentAuctionInfo(options: {
  auctionId?: string; txHash?: string;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams();
    if (options.auctionId) params.set("auctionId", options.auctionId);
    if (options.txHash) params.set("txHash", options.txHash);
    const res = await okxGet(`/api/v6/dex/aggregator/intent/auction-info?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "拍卖结果查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get liquidity pool list supported by the DEX aggregator */
export async function aggregatorLiquidity(chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain) });
    const res = await okxGet(`/api/v6/dex/aggregator/get-liquidity?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "流动性池列表查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get approval transaction data — user must approve OKX DEX router before swap (EVM). Returns calldata, approve contract address, gas estimate. */
export async function approveTransaction(options: {
  chain: string; tokenContractAddress: string; approveAmount: string;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({
      chainIndex: chainToId(options.chain),
      tokenContractAddress: options.tokenContractAddress,
      approveAmount: options.approveAmount,
    });
    const res = await okxGet(`/api/v6/dex/aggregator/approve-transaction?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "授权交易构造失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get swap transaction data from DEX aggregator. Returns full tx (calldata, to, value, gas) ready for signing/broadcasting. */
export async function swapQuote(options: {
  chain: string; amount: string; fromTokenAddress: string; toTokenAddress: string;
  userWalletAddress: string; slippagePercent: string;
  swapMode?: "exactIn" | "exactOut";          // default exactIn
  approveTransaction?: boolean;               // if true, returns signatureData with approval calldata
  approveAmount?: string;                     // approval amount (with decimals)
  swapReceiverAddress?: string;               // recipient of bought asset
  feePercent?: string;
  fromTokenReferrerWalletAddress?: string;
  toTokenReferrerWalletAddress?: string;
  positiveSlippagePercent?: string;           // whitelist only (Solana)
  positiveSlippageFeeAddress?: string;        // whitelist only
  gaslimit?: string;                          // EVM gas limit in wei
  gasLevel?: "average" | "fast" | "slow";     // gas price level (EVM)
  directRoute?: boolean;
  singleRouteOnly?: boolean;
  singlePoolPerHop?: boolean;
  assetAwareRouting?: boolean;
  callDataMemo?: string;                      // 64-byte hex string ("0x...")
  computeUnitPrice?: string;                  // Solana priority fee
  computeUnitLimit?: string;                  // Solana compute budget
  tips?: string;                              // Jito tips in SOL (0.0000000001 ~ 2)
  forJitoBundle?: boolean;
  dexIds?: string;
  excludeDexIds?: string;
  excludePoolAddresses?: string;
  disableRFQ?: string;
  priceImpactProtectionPercent?: string;      // 0-100, default 90
  autoSlippage?: boolean;
  maxAutoSlippagePercent?: string;
  maxCalldataSize?: string;
  maxAccounts?: string;
}): Promise<CliResult> {
  try {
    const params: Record<string, string> = {
      chainIndex: chainToId(options.chain),
      amount: options.amount,
      swapMode: options.swapMode || "exactIn",
      fromTokenAddress: options.fromTokenAddress,
      toTokenAddress: options.toTokenAddress,
      userWalletAddress: options.userWalletAddress,
      slippagePercent: options.slippagePercent,
    };
    if (options.approveTransaction !== undefined) params.approveTransaction = String(options.approveTransaction);
    if (options.approveAmount) params.approveAmount = options.approveAmount;
    if (options.swapReceiverAddress) params.swapReceiverAddress = options.swapReceiverAddress;
    if (options.feePercent) params.feePercent = options.feePercent;
    if (options.fromTokenReferrerWalletAddress) params.fromTokenReferrerWalletAddress = options.fromTokenReferrerWalletAddress;
    if (options.toTokenReferrerWalletAddress) params.toTokenReferrerWalletAddress = options.toTokenReferrerWalletAddress;
    if (options.positiveSlippagePercent) params.positiveSlippagePercent = options.positiveSlippagePercent;
    if (options.positiveSlippageFeeAddress) params.positiveSlippageFeeAddress = options.positiveSlippageFeeAddress;
    if (options.gaslimit) params.gaslimit = options.gaslimit;
    if (options.gasLevel) params.gasLevel = options.gasLevel;
    if (options.directRoute !== undefined) params.directRoute = String(options.directRoute);
    if (options.singleRouteOnly !== undefined) params.singleRouteOnly = String(options.singleRouteOnly);
    if (options.singlePoolPerHop !== undefined) params.singlePoolPerHop = String(options.singlePoolPerHop);
    if (options.assetAwareRouting !== undefined) params.assetAwareRouting = String(options.assetAwareRouting);
    if (options.callDataMemo) params.callDataMemo = options.callDataMemo;
    if (options.computeUnitPrice) params.computeUnitPrice = options.computeUnitPrice;
    if (options.computeUnitLimit) params.computeUnitLimit = options.computeUnitLimit;
    if (options.tips) params.tips = options.tips;
    if (options.forJitoBundle !== undefined) params.forJitoBundle = String(options.forJitoBundle);
    if (options.dexIds) params.dexIds = options.dexIds;
    if (options.excludeDexIds) params.excludeDexIds = options.excludeDexIds;
    if (options.excludePoolAddresses) params.excludePoolAddresses = options.excludePoolAddresses;
    if (options.disableRFQ) params.disableRFQ = options.disableRFQ;
    if (options.priceImpactProtectionPercent) params.priceImpactProtectionPercent = options.priceImpactProtectionPercent;
    if (options.autoSlippage !== undefined) params.autoSlippage = String(options.autoSlippage);
    if (options.maxAutoSlippagePercent) params.maxAutoSlippagePercent = options.maxAutoSlippagePercent;
    if (options.maxCalldataSize) params.maxCalldataSize = options.maxCalldataSize;
    if (options.maxAccounts) params.maxAccounts = options.maxAccounts;
    const qs = new URLSearchParams(params).toString();
    const res = await okxGet(`/api/v6/dex/aggregator/swap?${qs}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Swap报价查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get raw Solana swap instructions for custom transaction assembly. Returns instructionLists + addressLookupTableAccount for manual tx building. */
export async function swapInstruction(options: {
  chain: string; amount: string; fromTokenAddress: string; toTokenAddress: string;
  userWalletAddress: string; slippagePercent: string;
  autoSlippage?: boolean; maxAutoSlippagePercent?: string;
  maxCalldataSize?: string; maxAccounts?: string;
  swapReceiverAddress?: string; feePercent?: string;
  fromTokenReferrerWalletAddress?: string; toTokenReferrerWalletAddress?: string;
  positiveSlippagePercent?: string; positiveSlippageFeeAddress?: string;
  dexIds?: string; excludeDexIds?: string;
  forJitoBundle?: boolean; excludePoolAddresses?: string;
  disableRFQ?: string; directRoute?: boolean;
  singleRouteOnly?: boolean; singlePoolPerHop?: boolean;
  assetAwareRouting?: boolean; priceImpactProtectionPercent?: string;
  useTokenLedger?: boolean; computeUnitPrice?: string; computeUnitLimit?: string;
}): Promise<CliResult> {
  try {
    const params: Record<string, string> = {
      chainIndex: chainToId(options.chain),
      amount: options.amount,
      fromTokenAddress: options.fromTokenAddress,
      toTokenAddress: options.toTokenAddress,
      userWalletAddress: options.userWalletAddress,
      slippagePercent: options.slippagePercent,
    };
    if (options.autoSlippage !== undefined) params.autoSlippage = String(options.autoSlippage);
    if (options.maxAutoSlippagePercent) params.maxAutoSlippagePercent = options.maxAutoSlippagePercent;
    if (options.maxCalldataSize) params.maxCalldataSize = options.maxCalldataSize;
    if (options.maxAccounts) params.maxAccounts = options.maxAccounts;
    if (options.swapReceiverAddress) params.swapReceiverAddress = options.swapReceiverAddress;
    if (options.feePercent) params.feePercent = options.feePercent;
    if (options.fromTokenReferrerWalletAddress) params.fromTokenReferrerWalletAddress = options.fromTokenReferrerWalletAddress;
    if (options.toTokenReferrerWalletAddress) params.toTokenReferrerWalletAddress = options.toTokenReferrerWalletAddress;
    if (options.positiveSlippagePercent) params.positiveSlippagePercent = options.positiveSlippagePercent;
    if (options.positiveSlippageFeeAddress) params.positiveSlippageFeeAddress = options.positiveSlippageFeeAddress;
    if (options.dexIds) params.dexIds = options.dexIds;
    if (options.excludeDexIds) params.excludeDexIds = options.excludeDexIds;
    if (options.forJitoBundle !== undefined) params.forJitoBundle = String(options.forJitoBundle);
    if (options.excludePoolAddresses) params.excludePoolAddresses = options.excludePoolAddresses;
    if (options.disableRFQ) params.disableRFQ = options.disableRFQ;
    if (options.directRoute !== undefined) params.directRoute = String(options.directRoute);
    if (options.singleRouteOnly !== undefined) params.singleRouteOnly = String(options.singleRouteOnly);
    if (options.singlePoolPerHop !== undefined) params.singlePoolPerHop = String(options.singlePoolPerHop);
    if (options.assetAwareRouting !== undefined) params.assetAwareRouting = String(options.assetAwareRouting);
    if (options.priceImpactProtectionPercent) params.priceImpactProtectionPercent = options.priceImpactProtectionPercent;
    if (options.useTokenLedger !== undefined) params.useTokenLedger = String(options.useTokenLedger);
    if (options.computeUnitPrice) params.computeUnitPrice = options.computeUnitPrice;
    if (options.computeUnitLimit) params.computeUnitLimit = options.computeUnitLimit;
    const qs = new URLSearchParams(params).toString();
    const res = await okxGet(`/api/v6/dex/aggregator/swap-instruction?${qs}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Swap指令查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ═══════════════════════════════════════════
// WebSocket 实时推送
// ═══════════════════════════════════════════

const WS_URL = "wss://wsdex.okx.com/ws/v6/dex";

function signWs(): { key: string; sign: string; timestamp: string; passphrase: string } {
  const ts = Math.floor(Date.now() / 1000).toString();
  const prehash = ts + "GET" + "/users/self/verify";
  return { key: API_KEY, sign: crypto.createHmac("sha256", API_SECRET).update(prehash).digest("base64"), timestamp: ts, passphrase: API_PASSPHRASE };
}

export const WS_CHANNELS = {
  PRICE: "price",
  PRICE_INFO: "price-info",
  CANDLE1S: "dex-token-candle1s",
  CANDLE1M: "dex-token-candle1m",
  CANDLE3M: "dex-token-candle3m",
  CANDLE5M: "dex-token-candle5m",
  CANDLE15M: "dex-token-candle15m",
  CANDLE30M: "dex-token-candle30m",
  CANDLE1H: "dex-token-candle1H",
  CANDLE2H: "dex-token-candle2H",
  CANDLE4H: "dex-token-candle4H",
  CANDLE6H: "dex-token-candle6H",
  CANDLE12H: "dex-token-candle12H",
  CANDLE1D: "dex-token-candle1D",
  CANDLE2D: "dex-token-candle2D",
  CANDLE3D: "dex-token-candle3D",
  CANDLE5D: "dex-token-candle5D",
  CANDLE1W: "dex-token-candle1W",
  CANDLE1MO: "dex-token-candle1M",
  CANDLE3MO: "dex-token-candle3M",
  CANDLE6Hutc: "dex-token-candle6Hutc",
  CANDLE12Hutc: "dex-token-candle12Hutc",
  CANDLE1Dutc: "dex-token-candle1Dutc",
  CANDLE2Dutc: "dex-token-candle2Dutc",
  CANDLE3Dutc: "dex-token-candle3Dutc",
  CANDLE5Dutc: "dex-token-candle5Dutc",
  CANDLE1Wutc: "dex-token-candle1Wutc",
  CANDLE1Mutc: "dex-token-candle1Mutc",
  CANDLE3Mutc: "dex-token-candle3Mutc",
  TOKEN: "token",
  TRADES: "trades",
  SIGNAL: "dex-market-new-signal-openapi",
  MEMEPUMP: "memepump",
  MEME_NEW: "dex-market-memepump-new-token-openapi",
  MEME_METRICS: "dex-market-memepump-update-metrics-openapi",
  TRACKER_ADDRESS: "address-tracker-activity",
  TRACKER_KOL: "kol_smartmoney-tracker-activity",
} as const;

export interface WsSubscription {
  channel: string;
  chainIndex?: string;
  tokenContractAddress?: string;
  walletAddress?: string;
}

export class OkxWsClient {
  private ws: WebSocket | null = null;
  private subs: WsSubscription[] = [];
  private pingTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private auth = false;
  private stopping = false;
  private attempts = 0;
  private listeners: Map<string, Array<(data: any) => void>> = new Map();

  on(event: string, cb: (data: any) => void): void {
    const list = this.listeners.get(event) || [];
    list.push(cb);
    this.listeners.set(event, list);
  }

  connect(): void {
    if (this.ws) return;
    this.stopping = false;
    this.ws = new WebSocket(WS_URL);

    this.ws.on("open", () => {
      this.attempts = 0;
      const auth = signWs();
      this.ws!.send(JSON.stringify({ op: "login", args: [{ apiKey: auth.key, passphrase: auth.passphrase, timestamp: auth.timestamp, sign: auth.sign }] }));
    });

    this.ws.on("message", (raw: string) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.event === "login") {
          if (msg.code === "0") { this.auth = true; this.resub(); this.startPing(); this.emit("connected", {}); }
          else this.emit("error", { msg: `WS auth failed: ${msg.msg}` });
          return;
        }
        if (msg.event === "notice") { this.emit("notice", msg); return; }
        if (msg.event === "subscribe") { this.emit("subscribed", msg.arg); return; }
        if (msg.event === "error") { this.emit("error", msg); return; }
        // Standard push: { arg: { channel }, data: [...] }
        if (msg.arg?.channel && Array.isArray(msg.data)) {
          for (const item of msg.data) {
            this.emit(msg.arg.channel, item);
            this.emit("data", { channel: msg.arg.channel, data: item });
          }
        }
        // Signal push: data is in arg directly { arg: { channel, token, price, ... } }
        else if (msg.arg?.channel && msg.arg.token) {
          this.emit(msg.arg.channel, msg.arg);
          this.emit("data", { channel: msg.arg.channel, data: msg.arg });
        }
      } catch { /* ignore */ }
    });

    this.ws.on("close", (code: number) => {
      this.stopPing(); this.auth = false; this.ws = null;
      this.emit("disconnected", { code });
      if (!this.stopping) this.reconnect();
    });

    this.ws.on("error", (err: Error) => { this.emit("error", { msg: err.message }); });
  }

  disconnect(): void {
    this.stopping = true;
    this.stopPing();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) { this.ws.close(); this.ws = null; }
    this.auth = false; this.subs = [];
  }

  subscribe(channel: string, chainIndex: string, tokenContractAddress?: string, walletAddress?: string): void {
    this.subs.push({ channel, chainIndex, tokenContractAddress, walletAddress });
    if (this.auth) this.sendSub({ channel, chainIndex, tokenContractAddress, walletAddress });
  }

  unsubscribe(channel: string, chainIndex?: string, tokenContractAddress?: string, walletAddress?: string): void {
    this.subs = this.subs.filter(s => !(s.channel === channel && s.chainIndex === chainIndex && s.tokenContractAddress === tokenContractAddress && s.walletAddress === walletAddress));
    if (this.auth && this.ws) {
      const args: any = { channel };
      if (chainIndex) args.chainIndex = chainIndex;
      if (tokenContractAddress) args.tokenContractAddress = tokenContractAddress;
      if (walletAddress) args.walletAddress = walletAddress;
      this.ws.send(JSON.stringify({ op: "unsubscribe", args: [args] }));
    }
  }

  private sendSub(s: WsSubscription): void {
    const args: any = { channel: s.channel };
    if (s.chainIndex) args.chainIndex = s.chainIndex;
    if (s.tokenContractAddress) args.tokenContractAddress = s.tokenContractAddress;
    if (s.walletAddress) args.walletAddress = s.walletAddress;
    this.ws?.send(JSON.stringify({ op: "subscribe", args: [args] }));
  }

  private resub(): void { for (const s of this.subs) this.sendSub(s); }

  private emit(event: string, data: any): void {
    (this.listeners.get(event) || []).forEach(cb => cb(data));
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send("ping"); }, 25000);
  }

  private stopPing(): void { if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; } }

  private reconnect(): void {
    if (this.attempts >= 10) { this.emit("error", { msg: "Max reconnect reached" }); return; }
    this.attempts++;
    this.reconnectTimer = setTimeout(() => this.connect(), Math.min(1000 * Math.pow(2, this.attempts), 30000));
  }
}

let _ws: OkxWsClient | null = null;
export function getWsClient(): OkxWsClient {
  if (!_ws) _ws = new OkxWsClient();
  return _ws;
}

// ═══════════════════════════════════════════
// Pre-Transaction API (交易上链)
// ═══════════════════════════════════════════

/** Simulate a transaction before broadcasting. Returns intention, assetChange, gasUsed, failReason, risks. */
export async function simulateTransaction(options: {
  chain: string; fromAddress: string; toAddress: string;
  inputData: string; txAmount?: string; priorityFee?: string; gasPrice?: string;
}): Promise<CliResult> {
  try {
    const body: Record<string, unknown> = {
      chainIndex: chainToId(options.chain),
      fromAddress: options.fromAddress,
      toAddress: options.toAddress,
      txAmount: options.txAmount || "0",
      extJson: { inputData: options.inputData },
    };
    if (options.priorityFee) body.priorityFee = options.priorityFee;
    if (options.gasPrice) body.gasPrice = options.gasPrice;
    const res = await okxPost("/api/v6/dex/pre-transaction/simulate", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易模拟失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get dynamic gas price estimates per chain. Returns EVM (normal/min/max + EIP-1559) or Solana (priorityFee tiers). */
export async function getGasPrice(chain: string): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain) });
    const res = await okxGet(`/api/v6/dex/pre-transaction/gas-price?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Gas Price 查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get gas limit estimate from OKX API */
export async function getGasLimit(options: {
  chain: string; fromAddress: string; toAddress: string;
  txAmount?: string; inputData?: string;
}): Promise<CliResult> {
  try {
    const body: Record<string, unknown> = {
      chainIndex: chainToId(options.chain),
      fromAddress: options.fromAddress,
      toAddress: options.toAddress,
      txAmount: options.txAmount || "0",
    };
    if (options.inputData) body.extJson = { inputData: options.inputData };
    const res = await okxPost("/api/v6/dex/pre-transaction/gas-limit", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "Gas Limit 查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Broadcast a signed transaction via OKX API, with optional MEV protection */
export async function broadcastTransaction(options: {
  chain: string; signedTx: string; address: string;
  enableMevProtection?: boolean; jitoSignedTx?: string;
}): Promise<CliResult> {
  try {
    const body: Record<string, unknown> = {
      chainIndex: chainToId(options.chain),
      signedTx: options.signedTx,
      address: options.address,
    };
    const extraData: Record<string, unknown> = {};
    if (options.enableMevProtection) extraData.enableMevProtection = true;
    if (options.jitoSignedTx) extraData.jitoSignedTx = options.jitoSignedTx;
    if (Object.keys(extraData).length > 0) body.extraData = JSON.stringify(extraData);

    const res = await okxPost("/api/v6/dex/pre-transaction/broadcast-transaction", body);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易广播失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get supported chains for pre-transaction API */
export async function preTransactionSupportedChains(): Promise<CliResult> {
  try {
    const res = await okxGet("/api/v6/dex/pre-transaction/supported/chain");
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易上链支持链查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ═══════════════════════════════════════════
// Post-Transaction API (交易追踪)
// ═══════════════════════════════════════════

/** Query broadcast order list (sorted newest first). Filter by orderId and/or txStatus. */
export async function trackTransactionByOrderId(options: {
  address: string; chain: string;
  orderId?: string; txStatus?: "1" | "2" | "3"; // 1:排队 2:成功 3:失败
  cursor?: string; limit?: number;
}): Promise<CliResult> {
  try {
    const params = new URLSearchParams({
      address: options.address,
      chainIndex: chainToId(options.chain),
      limit: String(options.limit || 20),
    });
    if (options.orderId) params.set("orderId", options.orderId);
    if (options.txStatus) params.set("txStatus", options.txStatus);
    if (options.cursor) params.set("cursor", options.cursor);
    const res = await okxGet(`/api/v6/dex/post-transaction/orders?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "广播订单列表查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get transaction history by address */
export async function transactionsByAddressAdvanced(options: {
  address: string; chains: string; tokenContractAddress?: string;
  limit?: number; begin?: string; end?: string; cursor?: string;
}): Promise<CliResult> {
  try {
    const chainIds = options.chains.split(",").map(c => chainToId(c.trim()) || c).join(",");
    const params = new URLSearchParams({ address: options.address, chains: chainIds, limit: String(options.limit || 20) });
    if (options.tokenContractAddress) params.set("tokenContractAddress", options.tokenContractAddress);
    if (options.begin) params.set("begin", options.begin);
    if (options.end) params.set("end", options.end);
    if (options.cursor) params.set("cursor", options.cursor);
    const res = await okxGet(`/api/v6/dex/post-transaction/transactions-by-address?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易历史查询失败");
  } catch (e: any) { return fail(e.message); }
}

/** Get transaction detail by txHash */
export async function transactionDetailByTxHash(
  chain: string, txHash: string, itype?: string,
): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), txHash });
    if (itype) params.set("itype", itype);
    const res = await okxGet(`/api/v6/dex/post-transaction/transaction-detail-by-txhash?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "交易详情查询失败");
  } catch (e: any) { return fail(e.message); }
}

// ═══════════════════════════════════════════
// Swap History API
// ═══════════════════════════════════════════

/** Track swap by txHash with full token-level detail (status, from/to token amounts, gas, fees). */
export async function trackSwapHistory(
  chain: string, txHash: string, isFromMyProject?: boolean,
): Promise<CliResult> {
  try {
    const params = new URLSearchParams({ chainIndex: chainToId(chain), txHash });
    if (isFromMyProject !== undefined) params.set("isFromMyProject", String(isFromMyProject));
    const res = await okxGet(`/api/v6/dex/aggregator/history?${params}`);
    if (res.code === "0") return ok(res.data);
    return fail(res.msg || "兑换历史查询失败");
  } catch (e: any) { return fail(e.message); }
}

