"use client";

import { createPublicClient, createWalletClient, custom, http } from "viem";
import { xLayer } from "viem/chains";

// ── Public client (read-only) ──

export const publicClient = createPublicClient({
  chain: xLayer,
  transport: http("https://rpc.xlayer.tech"),
});

// ── Wallet client (via injected provider) ──

export function getWalletClient() {
  if (typeof window === "undefined" || !(window as any).ethereum) return null;
  return createWalletClient({
    chain: xLayer,
    transport: custom((window as any).ethereum),
  });
}

// ── Contract ──

export const CONTRACT_ADDRESS = "0x0000000000000000000000000000000000000000"; // TODO: deploy

export const GATEWAY_ABI = [
  { name: "claimFree", type: "function", stateMutability: "nonpayable", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "purchaseWithUSDG", type: "function", stateMutability: "nonpayable", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "purchaseWithUSDT", type: "function", stateMutability: "nonpayable", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "getKey", type: "function", stateMutability: "view", inputs: [{ name: "user", type: "address" }], outputs: [
    { name: "tokenId", type: "uint256" }, { name: "plan", type: "uint8" },
    { name: "purchasedAt", type: "uint256" }, { name: "expiresAt", type: "uint256" },
    { name: "active", type: "bool" },
  ]},
  { name: "isKeyValid", type: "function", stateMutability: "view", inputs: [{ name: "user", type: "address" }], outputs: [{ type: "bool" }] },
] as const;
