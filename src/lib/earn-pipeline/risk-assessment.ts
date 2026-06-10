import { executeToolCall } from "@/lib/tools/handler";
import type { ProtocolRisk } from "./types";

export async function riskAssessmentNode(state: any) {
  const { strategies, intent } = state;
  const chain = intent.chain;
  const reports: ProtocolRisk[] = [];

  for (const strategy of strategies) {
    for (const tc of strategy.toolCalls || []) {
      if (tc.name === "swap_execute" || tc.name === "swap_quote") {
        const targetAddr = tc.input?.to as string;
        if (targetAddr && targetAddr !== "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee" && !targetAddr.startsWith("So1")) {
          try {
            const scanResult = await executeToolCall("token_scan", { address: targetAddr, chain });
            if (scanResult.ok && scanResult.data) {
              const d = scanResult.data as any;
              reports.push({
                tokenAddress: targetAddr,
                tokenSymbol: (tc.input?.toSymbol as string) || d.symbol || "Unknown",
                chain,
                isHoneypot: d.isHoneypot || false,
                hasMintAuthority: d.mintAuthority || d.hasMintAuthority || false,
                lpBurned: d.lpBurned || d.lpLocked || false,
                overallRisk: d.riskLevel || d.overallRisk || "medium",
                warnings: d.warnings || [],
                gasCostEstimate: "待查询",
              });
            } else {
              reports.push({
                tokenAddress: targetAddr,
                tokenSymbol: (tc.input?.toSymbol as string) || "Unknown",
                chain,
                isHoneypot: false,
                hasMintAuthority: false,
                lpBurned: false,
                overallRisk: "unknown",
                warnings: ["无法验证代币安全性"],
                gasCostEstimate: "待查询",
              });
            }
          } catch {
            // skip failed scan
          }
        }
      }
    }
  }

  // Get gas estimate
  try {
    const gasResult = await executeToolCall("gas_price", { chain });
    const gasEstimate = gasResult.ok
      ? `~${(gasResult.data as any)?.gasPrice || (gasResult.data as any)?.fast || "?"} gwei`
      : "未知";
    for (const r of reports) {
      r.gasCostEstimate = gasEstimate;
    }
  } catch { /* skip */ }

  return {
    riskReports: reports,
    stage: "presenting" as const,
  };
}
