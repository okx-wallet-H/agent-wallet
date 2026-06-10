import { NextRequest, NextResponse } from "next/server";
import { getKline } from "@/lib/gateway/aggregator";
import { validateApiKey } from "@/lib/gateway/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import type { GatewayResponse, KlineResult } from "@/lib/gateway/types";
import { TIER_LIMITS } from "@/lib/gateway/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ chain: string; address: string }> },
) {
  const start = Date.now();
  const { chain, address } = await params;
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

  const bar = req.nextUrl.searchParams.get("bar") || "5m";
  const rawLimit = req.nextUrl.searchParams.get("limit");
  const resultLimit = rawLimit ? Math.min(Number(rawLimit), 500) : 100;
  const after = req.nextUrl.searchParams.get("after") || undefined;
  const before = req.nextUrl.searchParams.get("before") || undefined;

  let kline: KlineResult | null;
  let status = 200;
  try {
    kline = await getKline(decodeURIComponent(address), chain, bar, resultLimit, after, before);
    if (!kline) status = 502;
  } catch {
    kline = null;
    status = 502;
  }

  const body: GatewayResponse = kline
    ? { success: true, data: kline, meta: { plan: keyInfo.plan, cached: false, ttl: 0, latencyMs: Date.now() - start } }
    : { success: false, error: "K线数据获取失败" };

  return NextResponse.json(body, {
    status: kline ? status : 502,
    headers: { "X-RateLimit-Remaining": String(rate.remaining) },
  });
}
