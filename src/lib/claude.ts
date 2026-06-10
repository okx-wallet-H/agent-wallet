import Anthropic from '@anthropic-ai/sdk';

let client: Anthropic | null = null;

export function getAnthropicClient(): Anthropic {
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || '' });
  }
  return client;
}

export async function complete(params: {
  system: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  model?: string;
  maxTokens?: number;
}): Promise<string> {
  const c = getClaudeClient();
  const msg = await c.messages.create({
    model: params.model || 'claude-sonnet-4-6-20251101',
    max_tokens: params.maxTokens || 2048,
    system: params.system,
    messages: params.messages,
  });
  const text = (msg.content[0] as { type: 'text'; text: string }).text;
  return text;
}
