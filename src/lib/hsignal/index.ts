/**
 * ═══════════════════════════════════════════
 * H-Signal — Agent-Native Market Data Gateway
 *
 * Three product lines:
 *   🔍 SCAN   — Chain data + enrichment
 *   📡 SIGNAL — Smart money / KOL / whale / sentiment
 *   🎯 STRATEGY — DeFi strategies / portfolio / swaps
 *
 * Powered by OKX OnchainOS. Settled on X Layer.
 * ═══════════════════════════════════════════
 */

export const HSIGNAL_BRAND = {
  name: 'H-Signal',
  tagline: 'Agent-Native Market Data Gateway',
  description: 'Scan chains. Track signals. Deploy strategies. Built for AI agents, with human-friendly docs.',
  domain: 'hsignal.io',
  builderCode: 'yf83qce657mgxsjw',
  settlementChain: 'X Layer',
  settlementChainId: 196,
  version: '0.1.0',
} as const;

export const PRODUCT_LINES = {
  scan: {
    name: '扫链',
    description: '代币全景、K线数据、市场扫描、资讯聚合',
    free: true,
  },
  signal: {
    name: '信号',
    description: '聪明钱追踪、KOL监控、鲸鱼动向、社交情绪、Meme掘金',
    free: false,
    pricing: '0.03-0.08 OKB/次',
  },
  strategy: {
    name: '策略',
    description: 'DeFi理财、跟单定投、网格交易、DEX兑换',
    free: false,
    pricing: '0.02-0.10 OKB/次',
  },
} as const;

export const PAYMENT_METHODS = {
  protocol: {
    name: 'Agent Payments Protocol (x402)',
    description: '标准 HTTP 402 支付协议，Agent 自动付款',
  },
  subscription: {
    name: 'NFT 订阅 (GatewayKey)',
    description: 'ERC-721 密钥，免费/Pro 99U/月',
  },
  settlement: {
    chain: 'X Layer',
    chainId: 196,
    currency: 'OKB',
  },
} as const;

// Re-export from sub-modules
export { HSIGNAL_TOOLS, handleMcpList, handleMcpCall } from './mcp-server';
export type { McpTool, McpToolCall, McpToolResult } from './mcp-server';

export { withX402, getX402Pricing, X402_PRICING } from './x402';
export type { X402Price } from './x402';

export { HSIGNAL_BUILDER_CODE, getHsignalDataSuffix, xlayer, xlayerTestnet, createHsignalWalletClient, getBuilderCodeUrl } from './builder-codes';
