import { executeToolCall } from "@/lib/tools/handler";
import { resolveTokenAddress } from "@/lib/tools/resolver";
import type { DeFiOpportunity, TokenPriceInfo, WalletBalanceInfo, PipelineStage } from "./types";

export async function scanOpportunitiesNode(state: any) {
  const { intent } = state;
  const chain = intent.chain;
  const opportunities: DeFiOpportunity[] = [];
  const tokenPrices: TokenPriceInfo[] = [];
  let walletBalance: WalletBalanceInfo = { hasWallet: false, balances: [], totalValueUsd: 0 };
  let error = "";

  // Step 1: check wallet status
  const walletResult = await executeToolCall("wallet_status", {});
  if (walletResult.ok) {
    const connected = (walletResult.data as any)?.connected || (walletResult.data as any)?.address;
    if (connected) {
      walletBalance.hasWallet = true;
      const balResult = await executeToolCall("wallet_balance", { chain });
      if (balResult.ok && balResult.data) {
        const d = balResult.data as any;
        walletBalance = {
          hasWallet: true,
          balances: d.assets || d.balances || [],
          totalValueUsd: d.totalValueUsd || d.totalUsd || 0,
        };
      }
    }
  }

  // Step 2: search DeFi products
  const defiResult = await executeToolCall("defi_list", {
    keyword: intent.goal,
    chain,
    type: "earn",
  });
  if (defiResult.ok && Array.isArray(defiResult.data)) {
    const tops = (defiResult.data as any[]).slice(0, 8);
    for (const item of tops) {
      try {
        const pid = item.productId || item.id;
        const detail = pid ? await executeToolCall("defi_detail", { productId: String(pid) }) : null;
        if (detail?.ok) {
          const d = detail.data as any;
          opportunities.push({
            platform: d.platform || item.platform || item.name || "Unknown",
            productId: String(pid),
            chain: d.chain || item.chain || chain,
            type: d.type || item.type || "lending",
            apy: parseFloat(String(d.apy || item.apy || 0)),
            tvl: d.tvl || item.tvl,
            tokenSymbol: d.tokenSymbol || d.asset || item.tokenSymbol || "USDC",
            risk: d.risk || "low",
          });
        } else {
          opportunities.push({
            platform: item.platform || item.name || "Unknown",
            productId: String(pid),
            chain: item.chain || chain,
            type: item.type || "lending",
            apy: parseFloat(String(item.apy || 0)),
            tvl: item.tvl,
            tokenSymbol: item.tokenSymbol || item.asset || "USDC",
            risk: item.risk || "medium",
          });
        }
      } catch {
        // skip failed detail fetch
      }
    }
  } else if (!defiResult.ok) {
    error = defiResult.error || "DeFi市场扫描失败";
  }

  // Step 3: get stablecoin prices on target chain
  const stableSymbols = ["USDC", "USDT", "DAI"];
  for (const sym of stableSymbols) {
    try {
      const address = await resolveTokenAddress(sym, chain).catch(() => null);
      if (address) {
        const priceResult = await executeToolCall("token_price", { address, chain });
        if (priceResult.ok && priceResult.data) {
          const d = priceResult.data as any;
          tokenPrices.push({
            symbol: sym,
            address,
            priceUsd: typeof d.price === "number" ? d.price : parseFloat(String(d.price || 1)),
            change24h: d.change24h || d.change || 0,
            chain,
          });
        }
      }
    } catch { /* skip */ }
  }

  const stage: PipelineStage = error && opportunities.length === 0 ? "failed" : "strategizing";
  return { opportunities, tokenPrices, walletBalance, error, stage };
}
