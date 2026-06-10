import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const CEX_TOOL_DEFS: Tool[] = [];
export async function handleCexTool(_name: string, _input: Record<string, unknown>) {
  return { ok: true, data: {} };
}
