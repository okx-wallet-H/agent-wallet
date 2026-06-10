import { getAnthropicClient } from "@/lib/claude";

const PARSE_SYSTEM_PROMPT = `你是一个DeFi意图解析器。从用户输入中提取结构化理财意图。返回纯JSON，不要markdown。

{
  "budget": <number, 默认100>,
  "riskLevel": "low"|"medium"|"high",
  "chain": <链名, ethereum/base/arbitrum/solana/bsc/polygon/xlayer, 默认base>,
  "goal": <简短中文目标, <10字, 如'稳定币理财'/'最大化收益'/'蓝筹定投'>,
  "assetSymbol": <可选, 用户指定了代币才填, 如USDC/ETH/SOL>
}

规则:
- budget: 提取数字+'U'/'美元'/'美金', 没提到就100
- riskLevel: 没提→"low", 用户说"稳"/"安全"/"保本"→"low", "中等"→"medium", "冲"/"高收益"/"冒险"→"high"
- chain: 没提→"base", base链→"base", eth/以太坊→"ethereum", sol/solana→"solana", bsc/bnb→"bsc", arb→"arbitrum", polygon/matic→"polygon"
- goal: 简短概括用户目标
- assetSymbol: 只有用户明确说了某个代币才填`;

function parseJson(text: string): any {
  const cleaned = text.replace(/```(?:json)?/g, "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(cleaned);
}

export async function parseIntentNode(state: any) {
  const client = getAnthropicClient();
  try {
    const response = await client.messages.create({
      model: process.env.AI_MODEL || "deepseek-chat",
      system: PARSE_SYSTEM_PROMPT,
      messages: [{ role: "user", content: state.userInput }],
      max_tokens: 500,
    });

    const text = response.content[0]?.type === "text" ? response.content[0].text : "{}";
    const parsed = parseJson(text);

    return {
      intent: {
        budget: Math.max(1, Math.min(100000, parsed.budget || 100)),
        riskLevel: parsed.riskLevel || "low",
        chain: parsed.chain || "base",
        goal: parsed.goal || "稳定币理财",
        assetSymbol: parsed.assetSymbol,
      },
      stage: "scanning" as const,
    };
  } catch {
    return {
      intent: {
        budget: 100,
        riskLevel: "low" as const,
        chain: "base",
        goal: "稳定币理财",
      },
      stage: "scanning" as const,
    };
  }
}
