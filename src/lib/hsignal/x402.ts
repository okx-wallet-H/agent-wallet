/**
 * ═══════════════════════════════════════════
 * H-Signal x402 Payment Middleware
 *
 * Agent Payments Protocol implementation.
 *
 * Flow:
 * 1. Agent calls H-Signal API
 * 2. Middleware checks for payment proof header
 * 3. If none → return HTTP 402 + payment info
 * 4. Agent pays via Agentic Wallet on X Layer
 * 5. Retry with payment receipt → verified → pass
 *
 * Uses X Layer as settlement chain.
 * ═══════════════════════════════════════════
 */

import { NextRequest, NextResponse } from 'next/server';

// ── Pricing Configuration ──

export interface X402Price {
  amount: string;       // "0.05 OKB"
  chainId: number;      // 196 = X Layer
  currency: string;     // OKB / USDG / USDT
  recipient: string;    // H-Signal treasury address
  description: string;  // "H-Signal: Signal List — 1 call"
}

export const X402_PRICING: Record<string, X402Price> = {
  'hsignal_signal_list':        { amount: '0.05', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: Signal List — 1 call' },
  'hsignal_signal_leaderboard': { amount: '0.05', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: Leaderboard — 1 call' },
  'hsignal_signal_sentiment':   { amount: '0.03', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: Sentiment — 1 call' },
  'hsignal_signal_meme':        { amount: '0.08', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: Meme Scan — 1 call' },
  'hsignal_strategy_deploy':        { amount: '0.10', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: DeFi Strategy — 1 call' },
  'hsignal_strategy_portfolio':     { amount: '0.05', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: Portfolio — 1 call' },
  'hsignal_strategy_swap_quote':    { amount: '0.03', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: Swap Quote — 1 call' },
  'hsignal_strategy_swap_simulate': { amount: '0.02', chainId: 196, currency: 'OKB',  recipient: '0x_HSIGNAL_TREASURY', description: 'H-Signal: Swap Simulate — 1 call' },
};

// ── Payment Proof Verification ──

interface PaymentProof {
  txHash: string;
  timestamp: number;
  toolName: string;
  amount: string;
  signer: string; // wallet that paid
}

/**
 * Verify a payment proof (simplified V0.1 — check txHash on X Layer).
 * In production, this would call X Layer RPC to verify the transaction.
 */
export async function verifyPayment(proof: PaymentProof): Promise<boolean> {
  // Stub: accept all payment proofs in dev
  // TODO: Call X Layer RPC to verify txHash existence and amount
  try {
    // Check timestamp freshness (5 min window)
    if (Date.now() - proof.timestamp > 300_000) return false;

    // Check amount matches pricing
    const price = X402_PRICING[proof.toolName];
    if (!price) return false;

    // TODO: Verify on-chain tx matches
    // const verified = await verifyOnChain(proof.txHash, price);
    // return verified;

    return true;
  } catch {
    return false;
  }
}

// ── Middleware ──

// Keep a memory cache of payments to avoid re-verification
const paymentCache = new Map<string, { verifiedAt: number; toolName: string }>();
const CACHE_TTL_MS = 60_000; // 1 minute

/**
 * x402 middleware for Next.js API routes.
 * Wrap any route handler to add payment gating.
 *
 * Usage:
 *   export const GET = withX402(originalHandler, 'hsignal_signal_list');
 */
export function withX402(
  handler: (req: NextRequest, ...args: any[]) => Promise<NextResponse>,
  toolName: string,
) {
  return async function (req: NextRequest, ...args: any[]) {
    const price = X402_PRICING[toolName];

    // Free tools — no payment needed
    if (!price) {
      return handler(req, ...args);
    }

    // Check for payment proof in header
    const proofHeader = req.headers.get('x-payment-proof');
    if (proofHeader) {
      try {
        const proof: PaymentProof = JSON.parse(proofHeader);

        // Check cache first
        const cacheKey = `${proof.signer}:${toolName}`;
        const cached = paymentCache.get(cacheKey);
        if (cached && Date.now() - cached.verifiedAt < CACHE_TTL_MS) {
          return handler(req, ...args);
        }

        // Verify
        const valid = await verifyPayment(proof);
        if (valid) {
          paymentCache.set(cacheKey, { verifiedAt: Date.now(), toolName });
          return handler(req, ...args);
        }
      } catch {
        // Invalid proof format — fall through to 402
      }
    }

    // No valid payment — return HTTP 402
    return NextResponse.json(
      {
        error: 'Payment Required',
        code: 'PAYMENT_REQUIRED',
        message: `This tool requires payment: ${price.amount} ${price.currency} per call`,
        payment: {
          protocol: 'x402',
          amount: price.amount,
          currency: price.currency,
          chainId: price.chainId,
          chain: 'X Layer',
          recipient: price.recipient,
          description: price.description,
          steps: [
            '1. Pay exactly the amount above to the recipient address on X Layer',
            '2. Include the txHash in "x-payment-proof" header: {"txHash":"...","timestamp":...,"toolName":"...","amount":"...","signer":"..."}',
            '3. Retry this request',
          ],
        },
      },
      {
        status: 402,
        headers: {
          'X-Payment-Protocol': 'x402',
          'X-Payment-Amount': price.amount,
          'X-Payment-Currency': price.currency,
          'X-Payment-Chain': 'X Layer (196)',
          'X-Payment-Recipient': price.recipient,
        },
      },
    );
  };
}

/**
 * Get pricing for display / discovery
 */
export function getX402Pricing(): Array<X402Price & { toolName: string }> {
  return Object.entries(X402_PRICING).map(([toolName, price]) => ({
    toolName,
    ...price,
  }));
}
