import { executeCli } from "../cli-executor";
import { resolveTokenAddress, resolveChain, getExplorerUrl } from "./resolver";
import { handleCexTool } from "./cex";
import { handleOnchainTool } from "./onchain-full";
import type { CliResult } from "@/types/tools";
import {
  tokenPrice, tokenPriceInfo, tokenKline as apiTokenKline,
  tokenSearch as apiTokenSearch, tokenHot as apiTokenHot,
  signalList, leaderboardList, memeTokens,
  sentimentRanking, newsLatest, newsSearch,
  tokenTrades, tokenAdvancedInfo, trackerActivities,
  signalSupportedChains, memeTokenDetails, memeDevInfo,
  sentimentBySymbol, vibeTimeline, vibeTopKols,
  chainToId, swapQuote as apiSwapQuote,
} from "../okx-api";
import { executeSwap as solanaExecuteSwap, simulateOnly as solanaSimulateSwap } from "../solana/swap-executor";
import { executeSwapInstruction } from "../solana/instruction-builder";

function isAddress(s: string): boolean {
  return s.startsWith("0x") || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
}

async function resolveAddress(symbol: string, chain: string): Promise<string> {
  if (isAddress(symbol)) return symbol;
  return resolveTokenAddress(symbol, chain);
}

async function marketPrice(input: Record<string, unknown>) {
  const chain = resolveChain((input.chain as string) || "ethereum");
  const address = await resolveAddress(input.address as string, chain);
  return tokenPrice(address, chain);
}

async function tokenSearch(input: Record<string, unknown>) {
  const chains = input.chains ? String(input.chains) : undefined;
  return apiTokenSearch(input.query as string, chains);
}

async function tokenHot(input: Record<string, unknown>) {
  const chain = input.chain ? resolveChain(input.chain as string) : undefined;
  const limit = input.limit ? Number(input.limit) : 20;
  return apiTokenHot(chain, "4", limit);
}

async function tokenKline(input: Record<string, unknown>) {
  const chain = resolveChain((input.chain as string) || "ethereum");
  const address = await resolveAddress(input.address as string, chain);
  const bar = (input.bar as string) || "5m";
  const limit = input.limit ? Number(input.limit) : 100;
  return apiTokenKline(address, chain, bar, limit);
}

async function tokenInfo(input: Record<string, unknown>) {
  const chain = resolveChain((input.chain as string) || "ethereum");
  const address = await resolveAddress(input.address as string, chain);
  return tokenPriceInfo(address, chain);
}

async function swapQuote(input: Record<string, unknown>) {
  const chain = resolveChain(input.chain as string);
  const fromAddr = await resolveAddress(input.from as string, chain);
  const toAddr = await resolveAddress(input.to as string, chain);
  return apiSwapQuote({
    chain,
    amount: input.readableAmount as string,
    fromTokenAddress: fromAddr,
    toTokenAddress: toAddr,
    userWalletAddress: (input.userWalletAddress as string) || "",
    slippagePercent: (input.slippage as string) || "0.5",
    feePercent: input.feePercent as string,
    fromTokenReferrerWalletAddress: input.fromTokenReferrerWalletAddress as string,
    toTokenReferrerWalletAddress: input.toTokenReferrerWalletAddress as string,
  });
}

async function swapExecute(input: Record<string, unknown>): Promise<CliResult> {
  const chain = resolveChain(input.chain as string);
  const fromAddr = await resolveAddress(input.from as string, chain);
  const toAddr = await resolveAddress(input.to as string, chain);

  // Solana: use direct OKX DEX API + Solana Web3
  if (chain === "solana" || chain === "501") {
    const result = await solanaExecuteSwap({
      fromTokenAddress: fromAddr,
      toTokenAddress: toAddr,
      amount: input.amount as string || input.readableAmount as string,
      slippagePercent: input.slippage as string || "0.5",
      userWalletAddress: input.userWalletAddress as string,
      feePercent: input.feePercent as string,
    });

    if (result.success) {
      return {
        ok: true as const,
        data: {
          txHash: result.txHash,
          orderId: result.orderId,
          explorerUrl: result.explorerUrl,
          fromToken: result.fromToken,
          toToken: result.toToken,
          gasData: result.gasData,
        },
      };
    }
    return { ok: false as const, error: result.error || "Solana swap 执行失败" };
  }

  // Non-Solana: fallback to onchainos CLI
  const args = [
    "swap", "execute",
    "--from", fromAddr,
    "--to", toAddr,
    "--readable-amount", input.readableAmount as string,
    "--chain", chain,
    "--wallet", input.wallet as string,
  ];
  if (input.slippage) args.push("--slippage", input.slippage as string);
  return executeCli(args);
}

async function walletStatus() {
  return executeCli(["wallet", "status"]);
}

async function walletBalance(input: Record<string, unknown>) {
  const args = ["wallet", "balance"];
  if (input.chain) args.push("--chain", input.chain as string);
  return executeCli(args);
}

async function walletSend(input: Record<string, unknown>) {
  const args = [
    "wallet", "send",
    "--chain", input.chain as string,
    "--recipient", input.recipient as string,
    "--readable-amount", input.readableAmount as string,
  ];
  if (input.contractToken) args.push("--contract-token", input.contractToken as string);
  return executeCli(args);
}

async function walletLogin(input: Record<string, unknown>) {
  const args = ["wallet", "login", (input.email as string), "--locale", (input.locale as string) || "zh_CN"];
  return executeCli(args);
}

async function swapSimulate(input: Record<string, unknown>): Promise<CliResult> {
  const chain = resolveChain(input.chain as string);
  const fromAddr = await resolveAddress(input.from as string, chain);
  const toAddr = await resolveAddress(input.to as string, chain);

  if (chain === "solana" || chain === "501") {
    const result = await solanaSimulateSwap({
      fromTokenAddress: fromAddr,
      toTokenAddress: toAddr,
      amount: input.amount as string || input.readableAmount as string,
      slippagePercent: input.slippage as string || "0.5",
      userWalletAddress: input.userWalletAddress as string,
    });

    if (result.success) {
      return {
        ok: true as const,
        data: { quote: result.quote, simulation: result.simulation, computeUnits: result.computeUnits, gasData: result.gasData },
      };
    }
    return { ok: false as const, error: result.error || "模拟失败" };
  }

  return { ok: false as const, error: "swap_simulate 目前仅支持 Solana 链" };
}

async function swapInstructionBuild(input: Record<string, unknown>): Promise<CliResult> {
  const chain = resolveChain(input.chain as string);
  const userWallet = (input.userWalletAddress as string) || process.env.SOLANA_WALLET_ADDRESS || "";
  if (chain !== "solana" && chain !== "501") {
    return { ok: false as const, error: "swap_instruction 目前仅支持 Solana 链" };
  }
  if (!userWallet) {
    return { ok: false as const, error: "swap_instruction 需要 userWalletAddress" };
  }
  const result = await executeSwapInstruction({
    fromTokenAddress: input.from as string,
    toTokenAddress: input.to as string,
    amount: input.amount as string || input.readableAmount as string,
    userWalletAddress: userWallet,
    slippagePercent: input.slippage as string || "0.5",
    feePercent: input.feePercent as string,
  });

  if (result.success) {
    return { ok: true as const, data: { txId: result.txId, explorerUrl: result.explorerUrl } };
  }
  return { ok: false as const, error: result.error || "指令构建执行失败" };
}

async function walletVerify(input: Record<string, unknown>) {
  return executeCli(["wallet", "verify", input.code as string]);
}

type ToolHandler = (input: Record<string, unknown>) => Promise<CliResult>;

export const TOOL_HANDLERS: Record<string, ToolHandler> = {
  token_price: marketPrice,
  token_search: tokenSearch,
  token_hot: tokenHot,
  token_kline: tokenKline,
  token_info: tokenInfo,
  swap_quote: swapQuote,
  swap_execute: swapExecute,
  swap_simulate: swapSimulate,
  swap_instruction: swapInstructionBuild,
  wallet_status: walletStatus,
  wallet_balance: walletBalance,
  wallet_send: walletSend,
  wallet_login: walletLogin,
  wallet_verify: walletVerify,
};

const CEX_TOOL_NAMES = [
  "cex_status", "cex_account", "cex_assets", "cex_positions",
  "cex_strategies", "cex_strategy_plan", "cex_agent_runs", "cex_agent_status",
  "cex_ticker", "cex_trade_proposals", "cex_risk_evaluate", "cex_trade_open",
  "cex_cards", "cex_cards_stats", "cex_campaigns",
];

// Attach CEX handlers with bound tool names
for (const n of CEX_TOOL_NAMES) {
  (TOOL_HANDLERS as any)[n] = (input: Record<string, unknown>) => handleCexTool(n, input);
}

const ONCHAIN_NEW_TOOLS = [
  "signal_list", "news_latest", "news_search", "sentiment",
  "meme_tokens", "meme_dev", "leaderboard",
  "bridge_quote", "bridge_tokens",
  "gas_price", "tx_simulate", "tx_broadcast",
  "token_scan", "dapp_scan", "tx_scan", "approvals_check",
  "defi_list", "defi_detail",
  "limit_order", "limit_orders_list",
  "competition_list", "tracker_activities",
];

for (const n of ONCHAIN_NEW_TOOLS) {
  (TOOL_HANDLERS as any)[n] = (input: Record<string, unknown>) => handleOnchainTool(n, input);
}

// Override market data tools with direct API handlers
(TOOL_HANDLERS as any).signal_list = async (input: Record<string, unknown>) => {
  const chain = input.chain ? resolveChain(input.chain as string) : undefined;
  return signalList(chain, input.limit ? Number(input.limit) : 20, input.walletType as string);
};

(TOOL_HANDLERS as any).leaderboard = async (input: Record<string, unknown>) => {
  const chain = resolveChain((input.chain as string) || "solana");
  return leaderboardList(chain, (input.timeFrame as string) || "1", (input.sort as string) || "1", input.walletType as string);
};

(TOOL_HANDLERS as any).meme_tokens = async (input: Record<string, unknown>) => {
  const chain = input.chain ? resolveChain(input.chain as string) : "solana";
  return memeTokens({
    chain,
    stage: (input.stage as string) || "NEW",
    sort: (input.sort as string) || "createdTimestamp",
    order: (input.order as string) || "desc",
    limit: input.limit ? Number(input.limit) : 20,
  });
};

(TOOL_HANDLERS as any).sentiment = async (input: Record<string, unknown>) => {
  return sentimentRanking((input.timeFrame as string) || "1", "1", input.limit ? Number(input.limit) : 10);
};

(TOOL_HANDLERS as any).news_latest = async (input: Record<string, unknown>) => {
  return newsLatest({ limit: input.limit ? Number(input.limit) : 10 });
};

(TOOL_HANDLERS as any).news_search = async (input: Record<string, unknown>) => {
  return newsSearch((input.query || input.keyword) as string, { limit: input.limit ? Number(input.limit) : 10 });
};

(TOOL_HANDLERS as any).tracker_activities = async (input: Record<string, unknown>) => {
  return trackerActivities({
    trackerType: (input.trackerType || "1") as string,
    walletAddress: input.address as string,
    tradeType: input.tradeType as string,
    chainIndex: input.chain ? chainToId(resolveChain(input.chain as string)) : undefined,
  });
};

(TOOL_HANDLERS as any).meme_dev = async (input: Record<string, unknown>) => {
  const chain = input.chain ? resolveChain(input.chain as string) : "solana";
  return memeDevInfo(input.address as string, chain);
};

export async function executeToolCall(
  name: string,
  input: Record<string, unknown>
): Promise<CliResult> {
  const handler = TOOL_HANDLERS[name];
  if (!handler) return { ok: false, error: `未知工具: ${name}` };
  try {
    return await handler(input);
  } catch (err: any) {
    return { ok: false, error: err.message || "工具执行失败" };
  }
}

export { getExplorerUrl };
