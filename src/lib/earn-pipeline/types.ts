export interface EarnPipelineInput {
  userInput: string;
  sessionId?: string;
  userId?: string;
}

export interface EarnIntent {
  budget: number;
  riskLevel: "low" | "medium" | "high";
  chain: string;
  goal: string;
  assetSymbol?: string;
}

export interface DeFiOpportunity {
  platform: string;
  productId: string;
  chain: string;
  type: "lending" | "pool" | "earn";
  apy: number;
  tvl?: number;
  tokenSymbol: string;
  risk: "low" | "medium" | "high";
}

export interface TokenPriceInfo {
  symbol: string;
  address: string;
  priceUsd: number;
  change24h: number;
  chain: string;
}

export interface WalletBalanceInfo {
  hasWallet: boolean;
  balances: Array<{
    symbol: string;
    amount: number;
    valueUsd: number;
    chain: string;
  }>;
  totalValueUsd: number;
}

export interface EarnStrategy {
  id: string;
  title: string;
  description: string;
  expectedApy: number;
  riskLevel: "low" | "medium" | "high";
  steps: string[];
  toolCalls: Array<{
    name: string;
    input: Record<string, unknown>;
    description: string;
  }>;
  pros: string[];
  cons: string[];
}

export interface ProtocolRisk {
  tokenAddress: string;
  tokenSymbol: string;
  chain: string;
  isHoneypot: boolean;
  hasMintAuthority: boolean;
  lpBurned: boolean;
  overallRisk: "low" | "medium" | "high" | "critical" | "unknown";
  warnings: string[];
  gasCostEstimate: string;
}

export interface ExecutionResult {
  success: boolean;
  message: string;
  txHash?: string;
  explorerUrl?: string;
  chain?: string;
  executedStrategyTitle?: string;
  details?: Record<string, unknown>;
}

export type PipelineStage =
  | "parsing"
  | "scanning"
  | "strategizing"
  | "assessing"
  | "presenting"
  | "awaiting_confirmation"
  | "executing"
  | "completed"
  | "failed";
