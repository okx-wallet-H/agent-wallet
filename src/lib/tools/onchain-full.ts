import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const ONCHAIN_FULL_DEFS: Tool[] = [];
export async function handleOnchainTool(_name: string, _input: Record<string, unknown>) {
  return { ok: true, data: {} };
}
