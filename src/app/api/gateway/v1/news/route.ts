import { NextRequest, NextResponse } from "next/server";
import { getNews } from "@/lib/gateway/aggregator";
import { validateApiKey } from "@/lib/gateway/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import type { GatewayResponse, NewsResult } from "@/lib/gateway/types";
import { TIER_LIMITS } from "@/lib/gateway/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const start = Date.now();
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

  const query = req.nextUrl.searchParams.get("query") || undefined;
  const tokenSymbols = req.nextUrl.searchParams.get("symbols") || undefined;
  const rawLimit = req.nextUrl.searchParams.get("limit");
  const resultLimit = rawLimit ? Math.min(Number(rawLimit), 50) : 10;
  const importance = req.nextUrl.searchParams.get("importance") || undefined;

  let news: NewsResult;
  let status = 200;
  try {
    news = await getNews(query, tokenSymbols, resultLimit, importance);
  } catch {
    news = { items: [] };
    status = 502;
  }

  const body: GatewayResponse<NewsResult> = {
    success: true,
    data: news,
    meta: { plan: keyInfo.plan, cached: false, ttl: 0, latencyMs: Date.now() - start },
  };

  return NextResponse.json(body, {
    status,
    headers: { "X-RateLimit-Remaining": String(rate.remaining) },
  });
}
