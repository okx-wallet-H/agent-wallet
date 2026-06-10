import { NextRequest, NextResponse } from "next/server";
import { getTokenSnapshot } from "@/lib/gateway/aggregator";
import { validateApiKey } from "@/lib/gateway/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import type { GatewayResponse, TokenSnapshot } from "@/lib/gateway/types";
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

  // Auth
  const keyInfo = validateApiKey(apiKey);
  if (!keyInfo) {
    return NextResponse.json({ success: false, error: "无效的 API Key" }, { status: 401 });
  }

  // Rate limit
  const limit = TIER_LIMITS[keyInfo.plan];
  const rate = checkRateLimit(apiKey!, limit);
  if (!rate.allowed) {
    return NextResponse.json({ success: false, error: "请求过于频繁，请稍后重试" }, {
      status: 429,
      headers: { "X-RateLimit-Remaining": "0" },
    });
  }

  // Fetch
  const include = req.nextUrl.searchParams.get("include") || undefined;
  let snapshot: TokenSnapshot;
  let status = 200;
  try {
    snapshot = await getTokenSnapshot(decodeURIComponent(address), chain, include);
  } catch (err: any) {
    snapshot = { basic: { symbol: "?", name: "?", address, chain, price: null, change24h: null, volume24h: null, holders: null, logoUrl: null }, sentiment: null, risk: null, signal: null, topTraders: null };
    status = 502;
  }

  const body: GatewayResponse<TokenSnapshot> = {
    success: true,
    data: snapshot,
    meta: { plan: keyInfo.plan, cached: false, ttl: 0, latencyMs: Date.now() - start },
  };

  return NextResponse.json(body, {
    status,
    headers: { "X-RateLimit-Remaining": String(rate.remaining) },
  });
}
