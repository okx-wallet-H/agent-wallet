import type { EarnStrategy, ProtocolRisk, WalletBalanceInfo, PipelineStage } from "./types";

function riskLabel(level: string): string {
  return { low: "低风险", medium: "中等风险", high: "高风险", critical: "严重风险", unknown: "未知风险" }[level] || level;
}

export function presentPlanNode(state: any) {
  const { intent, strategies, riskReports, walletBalance, error } = state;

  const lines: string[] = [];
  lines.push(`## ${intent.budget}U 赚币计划`);
  lines.push("");
  lines.push(`**预算**: ${intent.budget}U | **风险偏好**: ${riskLabel(intent.riskLevel)} | **链**: ${intent.chain.toUpperCase()}`);
  lines.push(`**目标**: ${intent.goal}`);
  if (intent.assetSymbol) lines.push(`**指定资产**: ${intent.assetSymbol}`);
  lines.push("");

  if (error) {
    lines.push(`> 注意: ${error}`);
    lines.push("");
  }

  if (!walletBalance.hasWallet) {
    lines.push("> 未检测到已连接钱包。策略展示后需要先连接钱包才能执行。");
    lines.push("");
  }

  strategies.forEach((s: EarnStrategy, i: number) => {
    lines.push(`### 方案 ${i + 1}: ${s.title}`);
    lines.push(s.description);
    lines.push("");
    lines.push(`- 预期APY: **${s.expectedApy}%** | 风险: **${riskLabel(s.riskLevel)}**`);
    lines.push("");
    lines.push("**操作步骤**:");
    s.steps.forEach((step: string, j: number) => {
      lines.push(`${j + 1}. ${step}`);
    });
    lines.push("");
    if (s.toolCalls.length > 0) {
      lines.push("**需要的工具**:");
      s.toolCalls.forEach((tc: any) => {
        lines.push(`  - \`${tc.name}\`: ${tc.description}`);
      });
      lines.push("");
    }
    if (s.pros.length > 0) {
      lines.push(`**优点**: ${s.pros.join(" / ")}`);
    }
    if (s.cons.length > 0) {
      lines.push(`**缺点**: ${s.cons.join(" / ")}`);
    }
    lines.push("");
  });

  if (riskReports.length > 0) {
    lines.push("### 安全评估");
    lines.push("");
    for (const r of riskReports as ProtocolRisk[]) {
      const warnings = r.warnings.length > 0 ? ` (${r.warnings.join(", ")})` : "";
      lines.push(`- \`${r.tokenSymbol}\` (${r.chain}): 风险等级 **${riskLabel(r.overallRisk)}**${warnings}`);
      lines.push(`  - Gas: ${r.gasCostEstimate}`);
    }
    lines.push("");
  }

  const markdown = lines.join("\n");
  const stage: PipelineStage = "awaiting_confirmation";

  return { presentationMarkdown: markdown, stage, confirmedStrategyIndex: -1 };
}
