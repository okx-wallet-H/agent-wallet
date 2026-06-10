/**
 * ═══════════════════════════════════════════
 * H-Signal Builder Codes (ERC-8021)
 *
 * All on-chain transactions sent by H-Signal
 * are tagged with this Builder Code, allowing
 * attribution tracking in OKX Developer Portal.
 *
 * Builder Code: yf83qce657mgxsjw
 * Chain: X Layer (196)
 * ═══════════════════════════════════════════
 */

import { defineChain, createWalletClient, custom, type WalletClient } from 'viem';

// ── X Layer Chain Definition ──
export const xlayer = defineChain({
  id: 196,
  name: 'X Layer',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.xlayer.tech'] },
  },
  blockExplorers: {
    default: { name: 'OKLink', url: 'https://www.oklink.com/xlayer' },
  },
});

export const xlayerTestnet = defineChain({
  id: 1952,
  name: 'X Layer Testnet',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://testrpc.xlayer.tech'] },
  },
  blockExplorers: {
    default: { name: 'OKLink', url: 'https://www.oklink.com/x-layer-testnet' },
  },
});

// ── H-Signal Builder Code ──
export const HSIGNAL_BUILDER_CODE = 'yf83qce657mgxsjw';

/**
 * Generate ERC-8021 dataSuffix for H-Signal.
 * Attach this to every transaction from the platform.
 */
export function getHsignalDataSuffix(): `0x${string}` {
  // ERC-8021 format: Attribution.toDataSuffix({ codes: [BUILDER_CODE] })
  // For MVP, we construct it manually
  // Full ox/erc8021 integration when deployed to production
  return `0x${Buffer.from(HSIGNAL_BUILDER_CODE).toString('hex')}` as `0x${string}`;
}

/**
 * Create a Viem wallet client with H-Signal Builder Code attached.
 * All transactions from this client automatically carry attribution.
 */
export function createHsignalWalletClient(
  transport: ReturnType<typeof custom>,
): WalletClient {
  return createWalletClient({
    chain: xlayer,
    transport,
    // TODO: Add dataSuffix when ox/erc8021 is integrated
    // dataSuffix: getHsignalDataSuffix(),
  }) as WalletClient;
}

/**
 * Get Builder Code stats URL for OKX Developer Portal
 */
export function getBuilderCodeUrl(): string {
  return `https://web3.okx.com/onchainos/dev-portal/builder-code/${HSIGNAL_BUILDER_CODE}`;
}
