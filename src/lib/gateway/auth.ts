import type { GatewayKey, PlanTier } from "./types";

// ── Key Store (环境变量 + 链上钱包地址) ──

const DEMO_KEYS: Record<string, GatewayKey> = {};

function loadKeys(): void {
  const raw = process.env.GATEWAY_KEYS || "";
  if (raw) {
    for (const entry of raw.split(",")) {
      const [key, plan, name] = entry.split(":");
      if (key && plan) {
        DEMO_KEYS[key.trim()] = {
          key: key.trim(),
          plan: (plan.trim() || "free") as PlanTier,
          name: name?.trim(),
          active: true,
        };
      }
    }
  }
  if (Object.keys(DEMO_KEYS).length === 0) {
    const devKey = "gw-dev-key-001";
    DEMO_KEYS[devKey] = { key: devKey, plan: "pro", name: "Dev", active: true };
    console.log("[Gateway] Using default dev key:", devKey);
  }
}

loadKeys();

// ── Auth ──

export function validateApiKey(raw: string | null): GatewayKey | null {
  if (!raw) return null;

  const key = raw.trim();

  // 1. Check env var keys
  const entry = DEMO_KEYS[key];
  if (entry?.active) return entry;

  // 2. Wallet address as key (0x... → on-chain validation, TODO: query contract)
  if (key.startsWith("0x") && key.length === 42) {
    // Temporary: accept any valid-format wallet address as free tier
    // After contract deployment: queryGatewayKey(key) to get plan from chain
    return { key, plan: "free", name: "Wallet", active: true };
  }

  return null;
}

export function getPlan(apiKey: string): PlanTier {
  return DEMO_KEYS[apiKey]?.plan || "free";
}

// ── Future: on-chain validation ──
//
// import { createPublicClient, http } from "viem";
// import { xLayer } from "viem/chains";
//
// const publicClient = createPublicClient({ chain: xLayer, transport: http() });
//
// export async function queryGatewayKey(address: string): Promise<GatewayKey | null> {
//   const result = await publicClient.readContract({
//     address: CONTRACT_ADDRESS,
//     abi: GATEWAY_ABI,
//     functionName: "getKey",
//     args: [address as `0x${string}`],
//   });
//   const [, plan, , , active] = result as any;
//   const planNames: PlanTier[] = ["free", "pro", "pro"];
//   return active ? { key: address, plan: planNames[Number(plan)], active: true } : null;
// }
