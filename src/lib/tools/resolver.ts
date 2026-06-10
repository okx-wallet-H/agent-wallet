import { chainToId } from '../okx-api';

export function resolveChain(chain: string): string {
  const id = chainToId(chain);
  return id || chain;
}

export async function resolveTokenAddress(symbol: string, chain: string): Promise<string> {
  // If already an address, return as-is
  if (symbol.startsWith('0x') || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(symbol)) return symbol;
  // TODO: search token by symbol on chain
  return symbol;
}

export function getExplorerUrl(chain: string, txHash: string): string {
  return `https://www.oklink.com/${chain}/tx/${txHash}`;
}
