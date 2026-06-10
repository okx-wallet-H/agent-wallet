// ═══════════════════════════════════════════
// Gateway Types — 商户行情网关
// ═══════════════════════════════════════════

/** 商户等级 */
export type PlanTier = "free" | "basic" | "pro";

/** 商户 API Key 信息 */
export interface GatewayKey {
  key: string;
  plan: PlanTier;
  name?: string; // 商户名称
  active: boolean;
}

/** 统一成功响应 */
export interface GatewaySuccess<T = any> {
  success: true;
  data: T;
  meta: {
    plan: PlanTier;
    cached: boolean;
    ttl: number; // 缓存剩余秒数
    latencyMs: number;
  };
}

/** 统一错误响应 */
export interface GatewayError {
  success: false;
  error: string;
  code?: string;
}

export type GatewayResponse<T = any> = GatewaySuccess<T> | GatewayError;

// ── 代币全景 ──

export interface TokenBasic {
  symbol: string;
  name: string;
  address: string;
  chain: string;
  price: string | null;
  change24h: string | null;
  volume24h: string | null;
  holders: string | null;
  logoUrl: string | null;
}

export interface TokenSentiment {
  score: number | null; // 0-100 情绪分
  trend: "bullish" | "bearish" | "neutral" | "unknown";
  summaries: string[];
}

export interface TokenRisk {
  level: "low" | "medium" | "high" | "critical" | "unknown";
  isHoneypot: boolean | null;
  warnings: string[];
}

export interface TokenSignal {
  smartMoneyBuys: number;
  smartMoneySells: number;
  lastSignal: string | null; // 时间描述
  topBuys: Array<{ address: string; amount: string; time: string }>;
}

export interface TokenSnapshot {
  basic: TokenBasic;
  sentiment: TokenSentiment | null;
  risk: TokenRisk | null;
  signal: TokenSignal | null;
  topTraders: Array<{ address: string; pnl: string; winRate: string }> | null;
}

// ── 市场扫描 ──

export interface MarketScan {
  hotTokens: Array<{
    address: string; symbol: string; price: string; change24h: string | null;
  }>;
  signals: Array<{
    token: string; tokenAddress: string; action: string; amount: string; time: string;
  }>;
  leaderboard: Array<{
    address: string; pnl: string; winRate: string; totalTrades: number;
  }>;
  sentiment: Array<{
    token: string; score: number; trend: string;
  }>;
}

// ── K线 ──

export interface KlineResult {
  chain: string;
  address: string;
  bar: string; // 1m,5m,15m,1H,4H,1D...
  candles: Array<{
    time: number;   // unix ms
    open: string;
    high: string;
    low: string;
    close: string;
    volume: string;
  }>;
}

// ── 资讯 ──

export interface NewsResult {
  items: Array<{
    title: string;
    summary: string;
    url: string;
    source: string;
    publishedAt: string;
    sentiment: string | null;
    relatedTokens: string[];
  }>;
}

// ── 请求参数 ──

export interface TokenParams {
  chain: string;
  address: string;
  include?: string; // 逗号分隔: sentiment,risk,signal,traders
}

export interface MarketParams {
  chain: string;
  signalType?: string; // kol / smartmoney / whale
  limit?: number;
}

export interface KlineParams {
  chain: string;
  address: string;
  bar?: string;
  limit?: number;
  after?: string;
  before?: string;
}

export interface NewsParams {
  query?: string;
  tokenSymbols?: string;
  limit?: number;
  importance?: string;
}

// ── 速率限制配置 ──

export const TIER_LIMITS: Record<PlanTier, { maxRequests: number; windowMs: number }> = {
  free:   { maxRequests: 10,  windowMs: 60_000 },     // 10次/分钟
  basic:  { maxRequests: 60,  windowMs: 60_000 },     // 60次/分钟
  pro:    { maxRequests: 600, windowMs: 60_000 },     // 600次/分钟
};
