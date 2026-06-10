import { getAnthropicClient } from "@/lib/claude";
import { v4 as uuidv4 } from "uuid";
import type { EarnStrategy } from "./types";

const STRATEGY_SYSTEM_PROMPT = `你是一个DeFi理财策略师。根据用户意图和实时扫描的市场数据，生成2-3个具体的赚币策略。

返回纯JSON数组(不要markdown):
[
  {
    "title": "简短中文标题",
    "description": "一句话说明策略",
    "expectedApy": <number, 预期年化>,
    "riskLevel": "low"|"medium"|"high",
    "steps": ["步骤1", "步骤2", ...],
    "toolCalls": [
      {
        "name": "<工具名>",
        "input": { <工具参数> },
        "description": "这一步做什么"
      }
    ],
    "pros": ["优点1"],
    "cons": ["缺点1"]
  }
]

可用工具名: swap_quote, swap_execute, bridge_quote, defi_list, defi_detail, gas_price, wallet_status, wallet_balance

约束:
- 策略必须基于扫描到的实际DeFi产品, 不能编造
- 高收益(APY>30%)必须标high风险
- 优先推荐低风险(APY 3-15%)
- 如果扫描结果为空，生成一个基础的"USDC存入Aave V3 Base链"的简单策略作为fallback
- toolCalls顺序必须合理(先查价→再报价→再执行)
- swap_execute需要参数: from, to, readableAmount, chain, wallet`;

function parseJson(text: string): any {
  const cleaned = text.replace(/```(?:json)?/g, "").trim();
  const firstBracket = cleaned.indexOf("[");
  const lastBracket = cleaned.lastIndexOf("]");
  if (firstBracket >= 0 && lastBracket > firstBracket) {
    return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
  }
  return JSON.parse(cleaned);
}

function fallbackStrategy(intent: any): EarnStrategy[] {
  return [
    {
      id: uuidv4(),
      title: "USDC 存入 Aave V3 生息",
      description: `在 ${intent.chain.toUpperCase()} 链上将 ${intent.budget}U 兑换为 USDC 存入 Aave V3，获取稳定存款收益`,
      expectedApy: 4.5,
      riskLevel: "low",
      steps: [
        "检查钱包余额和连接状态",
        `在 ${intent.chain} 上获取 USDC 价格`,
        `${intent.budget > 0 ? "兑换 " + intent.budget + " USDC" : "准备 USDC"}`,
        "将 USDC 存入 Aave V3 协议",
      ],
      toolCalls: [
        { name: "wallet_balance", input: { chain: intent.chain }, description: "检查钱包余额" },
        { name: "swap_quote", input: { from: "USDC", to: "USDC", readableAmount: String(intent.budget), chain: intent.chain }, description: "获取USDC兑换报价" },
      ],
      pros: ["低风险，本金安全", "随时可取", "稳定年化收益"],
      cons: ["收益偏低", "Gas费可能影响小额存款"],
    },
  ];
}

export async function generateStrategyNode(state: any) {
  const { intent, opportunities, tokenPrices, walletBalance, error } = state;

  if (error && opportunities.length === 0) {
    return {
      strategies: fallbackStrategy(intent),
      stage: "assessing" as const,
    };
  }

  if (opportunities.length === 0) {
    return {
      strategies: fallbackStrategy(intent),
      stage: "assessing" as const,
      error: "未找到匹配的DeFi机会，使用默认策略",
    };
  }

  const client = getAnthropicClient();
  const prompt = `用户意图: ${JSON.stringify(intent, null, 2)}
扫描到的DeFi机会: ${JSON.stringify(opportunities.slice(0, 5), null, 2)}
代币价格: ${JSON.stringify(tokenPrices, null, 2)}
钱包余额: ${walletBalance.hasWallet ? JSON.stringify(walletBalance.totalValueUsd) : "未连接钱包"}

请根据以上数据生成2-3个赚币策略。`;
  try {
    const response = await client.messages.create({
      model: process.env.AI_MODEL || "deepseek-chat",
      system: STRATEGY_SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 2000,
    });

    const text = response.content[0]?.type === "text" ? response.content[0].text : "[]";
    const strategies: EarnStrategy[] = parseJson(text);

    const valid = strategies.filter(s => s.title && s.steps?.length > 0);
    if (valid.length === 0) return { strategies: fallbackStrategy(intent), stage: "assessing" };
    return {
      strategies: valid.map(s => ({ ...s, id: uuidv4() })),
      stage: "assessing" as const,
    };
  } catch {
    return {
      strategies: fallbackStrategy(intent),
      stage: "assessing" as const,
    };
  }
}
