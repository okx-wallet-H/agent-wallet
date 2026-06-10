/**
 * ═══════════════════════════════════════════
 * H-Signal MCP Server
 *
 * Makes H-Signal's scan / signal / strategy
 * tools discoverable by any MCP-compatible
 * AI agent. No docs needed.
 * ═══════════════════════════════════════════
 */

export interface McpTool {
  name: string;
  description: string;
  category: 'scan' | 'signal' | 'strategy';
  inputSchema: Record<string, unknown>;
  pricing: { free: boolean; pro: number };
}

export interface McpToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

export interface McpToolResult {
  content: Array<{ type: 'text' | 'json'; text?: string; data?: unknown }>;
  isError?: boolean;
  _meta?: { latencyMs: number; source: string };
}

// ── H-Signal Tools Manifest ──

export const HSIGNAL_TOOLS: McpTool[] = [
  // ═══════════════════════════════════════════
  // SCAN — 扫链
  // ═══════════════════════════════════════════
  {
    name: 'hsignal_scan_token',
    description: '代币全景扫描：基础信息(名称/符号/价格/涨跌/成交量/持有人) + 情绪评分 + 风险等级(蜜罐检测) + 聪明钱信号 + 顶级交易者。适合 Agent 做代币尽调。',
    category: 'scan',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: '代币合约地址' },
        chain: { type: 'string', description: '链名称: ethereum, solana, bsc, xlayer, base, arbitrum, polygon' },
        include: { type: 'string', description: '数据范围: sentiment,risk,signal,traders (逗号分隔)' },
      },
      required: ['address', 'chain'],
    },
    pricing: { free: true, pro: 0 },
  },
  {
    name: 'hsignal_scan_market',
    description: '市场扫描：热门代币排行 + 聪明钱/鲸鱼/KOL 信号 + 顶级交易者排行榜 + 市场情绪总览。适合 Agent 做市场概览。',
    category: 'scan',
    inputSchema: {
      type: 'object',
      properties: {
        chain: { type: 'string', description: '链名称' },
        signalType: { type: 'string', description: '信号类型: kol, smartmoney, whale' },
        limit: { type: 'number', description: '返回数量，默认20' },
      },
      required: ['chain'],
    },
    pricing: { free: true, pro: 0 },
  },
  {
    name: 'hsignal_scan_kline',
    description: 'K线/价格走势数据：OHLCV 蜡烛图，支持多周期。适合 Agent 做技术分析。',
    category: 'scan',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: '代币合约地址' },
        chain: { type: 'string', description: '链名称' },
        bar: { type: 'string', description: '周期: 1m,5m,15m,1H,4H,1D,1W' },
        limit: { type: 'number', description: 'K线数量，默认100' },
      },
      required: ['address', 'chain'],
    },
    pricing: { free: true, pro: 0 },
  },
  {
    name: 'hsignal_scan_news',
    description: '加密资讯聚合：跨平台新闻搜索，支持按代币符号过滤。适合 Agent 做舆情分析。',
    category: 'scan',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '搜索关键词' },
        tokenSymbols: { type: 'string', description: '关联代币符号，逗号分隔' },
        limit: { type: 'number', description: '返回数量，默认10' },
      },
      required: [],
    },
    pricing: { free: true, pro: 0 },
  },

  // ═══════════════════════════════════════════
  // SIGNAL — 信号
  // ═══════════════════════════════════════════
  {
    name: 'hsignal_signal_list',
    description: '聪明钱/鲸鱼/KOL 实时交易信号列表。适合 Agent 做跟单决策或风险预警。',
    category: 'signal',
    inputSchema: {
      type: 'object',
      properties: {
        chain: { type: 'string', description: '链名称' },
        walletType: { type: 'string', description: '钱包类型: smartmoney, kol, whale' },
        limit: { type: 'number', description: '返回数量，默认20' },
      },
      required: ['chain'],
    },
    pricing: { free: false, pro: 0.05 }, // 每次 0.05 OKB
  },
  {
    name: 'hsignal_signal_leaderboard',
    description: '顶级交易者排行榜：PnL、胜率、总交易数排行。适合 Agent 发现可跟单的地址。',
    category: 'signal',
    inputSchema: {
      type: 'object',
      properties: {
        chain: { type: 'string', description: '链名称' },
        timeFrame: { type: 'string', description: '时间范围: 1=24h, 7=7d, 30=30d' },
      },
      required: ['chain'],
    },
    pricing: { free: false, pro: 0.05 },
  },
  {
    name: 'hsignal_signal_sentiment',
    description: '代币社交情绪分析：情绪评分、Vibe 时间线、顶级 KOL 观点。适合 Agent 做情绪驱动交易。',
    category: 'signal',
    inputSchema: {
      type: 'object',
      properties: {
        tokenSymbols: { type: 'string', description: '代币符号，逗号分隔，如 "BTC,ETH,SOL"' },
        chain: { type: 'string', description: '链名称' },
        tokenAddress: { type: 'string', description: '代币合约地址' },
      },
      required: ['tokenSymbols'],
    },
    pricing: { free: false, pro: 0.03 },
  },
  {
    name: 'hsignal_signal_meme',
    description: 'Meme 代币掘金扫描：按阶段/市值/成交量筛选，含开发者信息、捆绑检测、同类代币。适合 Agent 做 Meme 投资。',
    category: 'signal',
    inputSchema: {
      type: 'object',
      properties: {
        chain: { type: 'string', description: '链名称，默认 solana' },
        stage: { type: 'string', description: '代币阶段: launching, growing, mature' },
        sortBy: { type: 'string', description: '排序: market_cap, volume, holders' },
        limit: { type: 'number', description: '返回数量，默认20' },
      },
      required: ['chain'],
    },
    pricing: { free: false, pro: 0.08 },
  },

  // ═══════════════════════════════════════════
  // STRATEGY — 策略
  // ═══════════════════════════════════════════
  {
    name: 'hsignal_strategy_deploy',
    description: 'DeFi 理财策略生成：输入预算和风险偏好，返回 2-3 个具体策略（含预期 APY、步骤、风险）。适合 Agent 帮用户做理财决策。',
    category: 'strategy',
    inputSchema: {
      type: 'object',
      properties: {
        budget: { type: 'number', description: '预算金额(USD)' },
        riskLevel: { type: 'string', description: '风险偏好: low, medium, high' },
        chain: { type: 'string', description: '链名称，默认 ethereum' },
        assetSymbol: { type: 'string', description: '偏好资产符号，如 USDC' },
      },
      required: ['budget', 'riskLevel'],
    },
    pricing: { free: false, pro: 0.10 },
  },
  {
    name: 'hsignal_strategy_portfolio',
    description: '钱包画像分析：持仓总览、DEX 交易历史、近期盈亏、单币盈亏。适合 Agent 做钱包诊断。',
    category: 'strategy',
    inputSchema: {
      type: 'object',
      properties: {
        walletAddress: { type: 'string', description: '钱包地址' },
        chain: { type: 'string', description: '链名称' },
        timeFrame: { type: 'string', description: '时间范围: 1=24h, 7=7d, 30=30d' },
      },
      required: ['walletAddress', 'chain'],
    },
    pricing: { free: false, pro: 0.05 },
  },
  {
    name: 'hsignal_strategy_swap_quote',
    description: '获取 DEX 兑换报价：聚合 500+ 流动性源的最佳路由。Agent 在做交易决策前必须调用此工具获取报价。',
    category: 'strategy',
    inputSchema: {
      type: 'object',
      properties: {
        fromToken: { type: 'string', description: '卖出代币合约地址或符号' },
        toToken: { type: 'string', description: '买入代币合约地址或符号' },
        amount: { type: 'string', description: '卖出金额' },
        chain: { type: 'string', description: '链名称' },
        slippage: { type: 'string', description: '滑点百分比，默认0.5' },
      },
      required: ['fromToken', 'toToken', 'amount', 'chain'],
    },
    pricing: { free: false, pro: 0.03 },
  },
  {
    name: 'hsignal_strategy_swap_simulate',
    description: '模拟兑换交易（不实际执行）：返回报价、模拟结果、预估 Gas。在执行真实交易前调用以验证可行性。',
    category: 'strategy',
    inputSchema: {
      type: 'object',
      properties: {
        fromToken: { type: 'string', description: '卖出代币合约地址' },
        toToken: { type: 'string', description: '买入代币合约地址' },
        amount: { type: 'string', description: '卖出金额' },
        chain: { type: 'string', description: '链名称' },
        slippage: { type: 'string', description: '滑点百分比，默认0.5' },
        walletAddress: { type: 'string', description: '钱包地址' },
      },
      required: ['fromToken', 'toToken', 'amount', 'chain'],
    },
    pricing: { free: false, pro: 0.02 },
  },
];

// ── MCP Protocol Handlers ──

/**
 * Handle MCP tools/list — return all available tools
 */
export function handleMcpList(): { tools: Array<{
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}> } {
  return {
    tools: HSIGNAL_TOOLS.map(t => ({
      name: t.name,
      description: `${t.description} [${t.category}] ${t.pricing.free ? '(免费)' : `(Pro: ${t.pricing.pro} OKB/次)`}`,
      inputSchema: t.inputSchema,
    })),
  };
}

/**
 * Handle MCP tools/call — execute a specific tool
 */
export async function handleMcpCall(call: McpToolCall): Promise<McpToolResult> {
  const start = Date.now();
  const tool = HSIGNAL_TOOLS.find(t => t.name === call.name);

  if (!tool) {
    return {
      content: [{ type: 'text', text: `Unknown tool: ${call.name}` }],
      isError: true,
      _meta: { latencyMs: Date.now() - start, source: 'hsignal-mcp' },
    };
  }

  // Route to handler
  try {
    const result = await routeMcpTool(call);
    return {
      ...result,
      _meta: { latencyMs: Date.now() - start, source: 'hsignal-mcp' },
    };
  } catch (err) {
    return {
      content: [{ type: 'text', text: `Tool execution failed: ${(err as Error).message}` }],
      isError: true,
      _meta: { latencyMs: Date.now() - start, source: 'hsignal-mcp' },
    };
  }
}

/**
 * Route MCP tool call to actual implementation
 */
async function routeMcpTool(call: McpToolCall): Promise<McpToolResult> {
  const { name, arguments: args } = call;

  // Dynamic import — only load OKX API when a tool is actually called
  const {
    tokenPriceInfo, tokenBasicInfo, tokenAdvancedInfo,
    tokenHot, tokenKline, tokenSearch,
    signalList, leaderboardList,
    newsLatest, newsSearch,
    sentimentRanking, sentimentBySymbol, vibeTimeline, vibeTopKols,
    memeTokens, memeTokenDetails, memeDevInfo,
    portfolioOverview, portfolioDexHistory, portfolioRecentPnl,
    swapQuote, swapInstruction,
    CHAIN_TO_ID,
  } = await import('../okx-api');

  // Also load gateway aggregator for composite calls
  const { getTokenSnapshot, getMarketScan, getKline, getNews } = await import('../gateway/aggregator');

  const chain = (args.chain as string) || 'xlayer';

  switch (name) {
    // ── SCAN ──
    case 'hsignal_scan_token': {
      const snapshot = await getTokenSnapshot(
        args.address as string, chain,
        (args.include as string) || undefined,
      );
      return { content: [{ type: 'json', data: snapshot }] };
    }
    case 'hsignal_scan_market': {
      const scan = await getMarketScan(
        chain,
        (args.signalType as string) || undefined,
        (args.limit as number) || 20,
      );
      return { content: [{ type: 'json', data: scan }] };
    }
    case 'hsignal_scan_kline': {
      const kline = await getKline(
        args.address as string, chain,
        (args.bar as string) || '5m',
        (args.limit as number) || 100,
      );
      return { content: [{ type: 'json', data: kline }] };
    }
    case 'hsignal_scan_news': {
      const news = await getNews(
        (args.query as string) || undefined,
        (args.tokenSymbols as string) || undefined,
        (args.limit as number) || 10,
      );
      return { content: [{ type: 'json', data: news }] };
    }

    // ── SIGNAL ──
    case 'hsignal_signal_list': {
      const sigs = await signalList(chain, (args.limit as number) || 20, (args.walletType as string) || undefined);
      return { content: [{ type: 'json', data: sigs }] };
    }
    case 'hsignal_signal_leaderboard': {
      const lb = await leaderboardList(chain, (args.timeFrame as string) || '1');
      return { content: [{ type: 'json', data: lb }] };
    }
    case 'hsignal_signal_sentiment': {
      const [sentiment, vibe] = await Promise.all([
        sentimentBySymbol(args.tokenSymbols as string, (args.timeFrame as string) || '1d'),
        args.tokenAddress
          ? vibeTimeline(chain, args.tokenAddress as string).catch(() => null)
          : Promise.resolve(null),
      ]);
      return { content: [{ type: 'json', data: { sentiment, vibe } }] };
    }
    case 'hsignal_signal_meme': {
      const memes = await memeTokens({
        chains: CHAIN_TO_ID[chain] || '501',
        sortBy: (args.sortBy as string) || 'market_cap',
        limit: (args.limit as number) || 20,
      });
      return { content: [{ type: 'json', data: memes }] };
    }

    // ── STRATEGY ──
    case 'hsignal_strategy_deploy': {
      const { runEarnPipeline } = await import('../earn-pipeline/graph');
      const result = await runEarnPipeline({
        userInput: `用 ${args.budget} USD 找 ${args.chain || 'ethereum'} 上风险${args.riskLevel || 'low'}的 DeFi 理财机会${args.assetSymbol ? `，偏好 ${args.assetSymbol}` : ''}`,
      });
      return { content: [{ type: 'json', data: result }] };
    }
    case 'hsignal_strategy_portfolio': {
      const [overview, pnl] = await Promise.all([
        portfolioOverview(args.walletAddress as string, chain, (args.timeFrame as string) || '1'),
        portfolioRecentPnl(args.walletAddress as string, chain),
      ]);
      return { content: [{ type: 'json', data: { overview, recentPnl: pnl } }] };
    }
    case 'hsignal_strategy_swap_quote': {
      const quote = await swapQuote({
        chain,
        fromTokenAddress: args.fromToken as string,
        toTokenAddress: args.toToken as string,
        amount: args.amount as string,
        slippagePercent: (args.slippage as string) || '0.5',
        userWalletAddress: (args.walletAddress as string) || '',
      });
      return { content: [{ type: 'json', data: quote }] };
    }
    case 'hsignal_strategy_swap_simulate': {
      const { simulateTransaction } = await import('../okx-api');
      const sim = await simulateTransaction({
        chain,
        fromTokenAddress: args.fromToken as string,
        toTokenAddress: args.toToken as string,
        amount: args.amount as string,
        userWalletAddress: (args.walletAddress as string) || '',
        slippagePercent: (args.slippage as string) || '0.5',
      });
      return { content: [{ type: 'json', data: sim }] };
    }

    default:
      return {
        content: [{ type: 'text', text: `Tool ${name} not yet implemented` }],
        isError: true,
      };
  }
}
