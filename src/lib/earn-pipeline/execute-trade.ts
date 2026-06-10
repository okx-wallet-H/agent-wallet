import { executeToolCall, getExplorerUrl } from "@/lib/tools/handler";
import type { ExecutionResult, PipelineStage } from "./types";

export async function executeTradeNode(state: any) {
  const { strategies, confirmedStrategyIndex, intent } = state;
  const chain = intent.chain;

  if (confirmedStrategyIndex < 0 || !strategies?.[confirmedStrategyIndex]) {
    return {
      executionResult: { success: false, message: "未选择策略，无法执行" },
      stage: "failed" as PipelineStage,
    };
  }

  const strategy = strategies[confirmedStrategyIndex];
  const results: Record<string, unknown> = {};
  let lastOk = true;

  for (const tc of strategy.toolCalls) {
    if (!lastOk) break;

    try {
      const result = await executeToolCall(tc.name, tc.input);
      if (result.ok) {
        results[tc.name] = result.data;
      } else if (result.confirming) {
        return {
          executionResult: {
            success: false,
            message: result.message || "交易需要用户确认",
            chain,
            details: { ...results, confirming: result },
          },
          stage: "awaiting_confirmation" as PipelineStage,
        };
      } else {
        lastOk = false;
        results[tc.name] = { error: result.error };
      }
    } catch (err: any) {
      lastOk = false;
      results[tc.name] = { error: err.message };
    }
  }

  const txHash = (results.swap_execute as any)?.txHash || (results as any)?.txHash;
  const explorerUrl = txHash && chain ? getExplorerUrl(chain, String(txHash)) : undefined;

  const executionResult: ExecutionResult = {
    success: lastOk,
    message: lastOk
      ? `策略 "${strategy.title}" 执行成功`
      : "策略执行部分失败，请检查详情",
    txHash: txHash ? String(txHash) : undefined,
    explorerUrl,
    chain,
    executedStrategyTitle: strategy.title,
    details: results,
  };

  return {
    executionResult,
    stage: "completed" as PipelineStage,
  };
}
