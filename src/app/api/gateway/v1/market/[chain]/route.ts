import { NextRequest, NextResponse } from "next/server";
import { getMarketScan } from "@/lib/gateway/aggregator";
import { validateApiKey } from "@/lib/gateway/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import type { GatewayResponse, MarketScan } from "@/lib/gateway/types";
import { TIER_LIMITS } from "@/lib/gateway/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ chain: string }> },
) {
  const start = Date.now();
  const { chain } = await params;
  const apiKey = req.headers.get("x-api-key");

  const keyInfo = validateApiKey(apiKey);
  if (!keyInfo) {
    return NextResponse.json({ success: false, error: "无效的 API Key" }, { status: 401 });
  }

  const limit = TIER_LIMITS[keyInfo.plan];
  const rate = checkRateLimit(apiKey!, limit);
  if (!rate.allowed) {
    return NextResponse.json({ success: false, error: "请求过于频繁" }, {
      status: 429,
      headers: { "X-RateLimit-Remaining": "0" },
    });
  }

  const signalType = req.nextUrl.searchParams.get("signalType") || undefined;
  const rawLimit = req.nextUrl.searchParams.get("limit");
  const resultLimit = rawLimit ? Math.min(Number(rawLimit), 50) : 20;

  let scan: MarketScan;
  let status = 200;
  try {
    scan = await getMarketScan(chain, signalType, resultLimit);
  } catch {
    scan = { hotTokens: [], signals: [], leaderboard: [], sentiment: [] };
    status = 502;
  }

  const body: GatewayResponse<MarketScan> = {
    success: true,
    data: scan,
    meta: { plan: keyInfo.plan, cached: false, ttl: 0, latencyMs: Date.now() - start },
  };

  return NextResponse.json(body, {
    status,
    headers: { "X-RateLimit-Remaining": String(rate.remaining) },
  });
}
