/**
 * ═══════════════════════════════════════════
 * H-Signal MCP Endpoint
 *
 * Standard Model Context Protocol endpoint.
 * AI agents discover and call H-Signal tools
 * through this single endpoint — no docs needed.
 *
 * POST /api/mcp
 * Body: { method: "tools/list" | "tools/call", params?: {...} }
 * ═══════════════════════════════════════════
 */

import { NextRequest, NextResponse } from 'next/server';
import { handleMcpList, handleMcpCall } from '@/lib/hsignal/mcp-server';
import { validateApiKey } from '@/lib/gateway/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { TIER_LIMITS } from '@/lib/gateway/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface McpRequest {
  jsonrpc: '2.0';
  id?: string | number;
  method: string;
  params?: Record<string, unknown>;
}

export async function POST(req: NextRequest) {
  const start = Date.now();

  let body: McpRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null },
      { status: 400 },
    );
  }

  const id = body.id ?? null;

  // tools/list doesn't require auth (discovery)
  if (body.method === 'tools/list') {
    const result = handleMcpList();
    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      result,
      _meta: { server: 'hsignal-mcp', latencyMs: Date.now() - start },
    });
  }

  // All other methods require API key
  const apiKey = req.headers.get('x-api-key');
  const keyInfo = validateApiKey(apiKey);
  if (!keyInfo) {
    return NextResponse.json(
      { jsonrpc: '2.0', error: { code: -32001, message: 'Invalid API key. Get one at https://hsignal.io' }, id },
      { status: 401 },
    );
  }

  // Rate limit
  const limit = TIER_LIMITS[keyInfo.plan];
  const rate = checkRateLimit(apiKey!, limit);
  if (!rate.allowed) {
    return NextResponse.json(
      { jsonrpc: '2.0', error: { code: -32002, message: 'Rate limit exceeded' }, id },
      { status: 429, headers: { 'X-RateLimit-Remaining': '0' } },
    );
  }

  // Route
  switch (body.method) {
    case 'tools/call': {
      const params = body.params as { name?: string; arguments?: Record<string, unknown> } | undefined;
      if (!params?.name) {
        return NextResponse.json(
          { jsonrpc: '2.0', error: { code: -32602, message: 'Missing tool name' }, id },
          { status: 400 },
        );
      }
      const result = await handleMcpCall({
        name: params.name,
        arguments: params.arguments ?? {},
      });
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result,
      });
    }

    default:
      return NextResponse.json(
        { jsonrpc: '2.0', error: { code: -32601, message: `Method not found: ${body.method}` }, id },
        { status: 404 },
      );
  }
}

// GET /api/mcp — return server info
export async function GET() {
  return NextResponse.json({
    name: 'H-Signal MCP Server',
    version: '0.1.0',
    description: 'Agent-native market data gateway. Scan chains, track signals, deploy strategies.',
    endpoints: {
      mcp: 'POST /api/mcp',
      docs: 'https://hsignal.io/docs',
      gateway: '/api/gateway/v1',
    },
    tools: {
      scan: ['hsignal_scan_token', 'hsignal_scan_market', 'hsignal_scan_kline', 'hsignal_scan_news'],
      signal: ['hsignal_signal_list', 'hsignal_signal_leaderboard', 'hsignal_signal_sentiment', 'hsignal_signal_meme'],
      strategy: ['hsignal_strategy_deploy', 'hsignal_strategy_portfolio', 'hsignal_strategy_swap_quote', 'hsignal_strategy_swap_simulate'],
    },
    pricing: {
      free: '10 req/min, scan tools only',
      pro: '600 req/min, all tools, $99/mo',
    },
  });
}
