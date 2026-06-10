import {
  Connection, Keypair, VersionedTransaction, Transaction,
  ComputeBudgetProgram, TransactionMessage, PublicKey,
} from "@solana/web3.js";
import base58 from "bs58";
import {
  swapQuote, simulateTransaction, getGasLimit,
  broadcastTransaction, trackTransactionByOrderId, trackSwapHistory,
  chainToId,
} from "../okx-api";
import type { CliResult } from "@/types/tools";

// ── Config ──

const SOLANA_RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const SOLANA_CHAIN_ID = "501";
const DEFAULT_COMPUTE_UNITS = 300000;
const DEFAULT_PRIORITY_FEE = 1000; // microLamports

let _connection: Connection | null = null;
function getConnection(): Connection {
  if (!_connection) _connection = new Connection(SOLANA_RPC, "confirmed");
  return _connection;
}

function getWallet(): Keypair | null {
  const pk = process.env.SOLANA_PRIVATE_KEY;
  if (!pk) return null;
  try {
    return Keypair.fromSecretKey(base58.decode(pk));
  } catch { return null; }
}

// ── Types ──

export interface SwapParams {
  fromTokenAddress: string;
  toTokenAddress: string;
  amount: string;          // raw amount (lamports for SOL)
  slippagePercent?: string;
  userWalletAddress?: string;
  feePercent?: string;
  fromTokenReferrerWalletAddress?: string;
  toTokenReferrerWalletAddress?: string;
  autoSlippage?: string;
  maxAutoSlippagePercent?: string;
}

export interface GasData {
  estimatedComputeUnits: number;
  priorityFee: number;
  blockhash: string;
}

export interface SwapResult {
  success: boolean;
  txHash?: string;
  orderId?: string;
  explorerUrl?: string;
  fromToken?: { symbol: string; amount: string };
  toToken?: { symbol: string; amount: string };
  gasData?: GasData;
  error?: string;
  stage?: string; // which stage failed
}

// ═══════════════════════════════════════════
// Step 1: Get swap quote (wraps existing swapQuote)
// ═══════════════════════════════════════════

export async function getSwapQuote(params: SwapParams): Promise<CliResult> {
  return swapQuote({
    chain: "solana",
    amount: params.amount,
    fromTokenAddress: params.fromTokenAddress,
    toTokenAddress: params.toTokenAddress,
    userWalletAddress: params.userWalletAddress || process.env.SOLANA_WALLET_ADDRESS || "",
    slippagePercent: params.slippagePercent || "0.5",
    feePercent: params.feePercent,
    fromTokenReferrerWalletAddress: params.fromTokenReferrerWalletAddress,
    toTokenReferrerWalletAddress: params.toTokenReferrerWalletAddress,
  });
}

// ═══════════════════════════════════════════
// Step 2: Simulate via OKX API
// ═══════════════════════════════════════════

export async function simulateSwap(swapData: any): Promise<CliResult> {
  const tx = swapData?.tx;
  if (!tx) return { ok: false, error: "swap data 缺少 tx 字段" };

  return simulateTransaction({
    chain: "solana",
    fromAddress: tx.from,
    toAddress: tx.to,
    txAmount: tx.value || "0",
    inputData: tx.data || "",
  });
}

// ═══════════════════════════════════════════
// Step 3: Get compute units
// ═══════════════════════════════════════════

/** Try OKX gas-limit API first, fallback to RPC simulation */
export async function getComputeUnits(swapData: any): Promise<{
  computeUnits: number; source: "api" | "rpc" | "default";
}> {
  const tx = swapData?.tx;
  if (!tx) return { computeUnits: DEFAULT_COMPUTE_UNITS, source: "default" };

  // Try OKX API first
  try {
    const res = await getGasLimit({
      chain: "solana",
      fromAddress: tx.from,
      toAddress: tx.to,
      txAmount: tx.value,
      inputData: tx.data,
    });
    if (res.ok && res.data) {
      const gasLimit = parseInt((res.data as any).gasLimit || "0");
      if (gasLimit > 0) return { computeUnits: gasLimit, source: "api" };
    }
  } catch { /* fall through to RPC */ }

  // Fallback: RPC simulation
  try {
    const conn = getConnection();
    const decoded = base58.decode(tx.data);
    let transaction: VersionedTransaction;
    try {
      transaction = VersionedTransaction.deserialize(decoded);
    } catch {
      return { computeUnits: DEFAULT_COMPUTE_UNITS, source: "default" };
    }

    const { blockhash } = await conn.getLatestBlockhash("confirmed");
    transaction.message.recentBlockhash = blockhash;

    const sim = await conn.simulateTransaction(transaction, {
      replaceRecentBlockhash: true,
      commitment: "processed",
    });

    if (sim.value.err) return { computeUnits: DEFAULT_COMPUTE_UNITS, source: "default" };

    const consumed = sim.value.unitsConsumed || DEFAULT_COMPUTE_UNITS;
    const withBuffer = Math.ceil(consumed * 1.2); // 20% buffer
    return { computeUnits: withBuffer, source: "rpc" };
  } catch {
    return { computeUnits: DEFAULT_COMPUTE_UNITS, source: "default" };
  }
}

// ═══════════════════════════════════════════
// Step 4: Prepare transaction (deserialize + add compute budget + update blockhash)
// ═══════════════════════════════════════════

export async function prepareTransaction(
  swapData: any, computeUnits?: number,
): Promise<{ transaction: VersionedTransaction; gasData: GasData }> {
  const conn = getConnection();
  const { blockhash } = await conn.getLatestBlockhash("confirmed");

  const txData = swapData?.tx?.data;
  if (!txData) throw new Error("swap data 缺少 tx.data");

  const decoded = base58.decode(txData);

  let tx: VersionedTransaction;
  try {
    tx = VersionedTransaction.deserialize(decoded);
  } catch {
    const legacy = Transaction.from(decoded);
    // Convert legacy to versioned
    tx = new VersionedTransaction(
      new TransactionMessage({
        payerKey: legacy.feePayer || new PublicKey(swapData.tx.from),
        recentBlockhash: blockhash,
        instructions: legacy.instructions,
      }).compileToV0Message(),
    );
  }

  // Update blockhash
  tx.message.recentBlockhash = blockhash;

  // Check if compute budget instructions already exist
  const ComputeBudgetProgramId = new PublicKey("ComputeBudget111111111111111111111111111111");
  const hasComputeBudget = tx.message.staticAccountKeys.some(
    key => key.equals(ComputeBudgetProgramId),
  );

  const cu = computeUnits || DEFAULT_COMPUTE_UNITS;
  const pf = DEFAULT_PRIORITY_FEE;

  if (!hasComputeBudget && cu > 0) {
    // Build new message with compute budget instructions prepended
    const existingIxs = [...tx.message.compiledInstructions];
    const existingKeys = [...tx.message.staticAccountKeys];

    let programIndex = existingKeys.findIndex(k => k.equals(ComputeBudgetProgramId));
    if (programIndex === -1) {
      programIndex = existingKeys.length;
      existingKeys.push(ComputeBudgetProgramId);
    }

    const setLimitIx = ComputeBudgetProgram.setComputeUnitLimit({ units: cu });
    const setPriceIx = ComputeBudgetProgram.setComputeUnitPrice({ microLamports: pf });

    const newIxs = [
      { programIdIndex: programIndex, accountKeyIndexes: [], data: setLimitIx.data },
      { programIdIndex: programIndex, accountKeyIndexes: [], data: setPriceIx.data },
      ...existingIxs,
    ];

    // Compile new message
    const newMessage = new TransactionMessage({
      payerKey: new PublicKey(swapData.tx.from),
      recentBlockhash: blockhash,
      instructions: newIxs.map(ix => ({
        programId: existingKeys[ix.programIdIndex],
        keys: ix.accountKeyIndexes.map(idx => ({
          pubkey: existingKeys[idx],
          isSigner: false,
          isWritable: false,
        })),
        data: Buffer.from(ix.data),
      })),
    }).compileToV0Message();

    tx = new VersionedTransaction(newMessage);
  }

  return {
    transaction: tx,
    gasData: { estimatedComputeUnits: cu, priorityFee: pf, blockhash },
  };
}

// ═══════════════════════════════════════════
// Step 5: Sign transaction
// ═══════════════════════════════════════════

export function signTransaction(
  transaction: VersionedTransaction, wallet?: Keypair,
): string {
  const signer = wallet || getWallet();
  if (!signer) throw new Error("未配置 SOLANA_PRIVATE_KEY，无法签名");

  transaction.sign([signer]);
  return base58.encode(transaction.serialize());
}

// ═══════════════════════════════════════════
// Step 6 + 7: Broadcast + Track
// ═══════════════════════════════════════════

export async function broadcastAndTrack(
  signedTx: string, userAddress: string,
  options?: { enableMevProtection?: boolean; jitoSignedTx?: string },
): Promise<{ txHash?: string; orderId?: string; success: boolean; error?: string }> {
  // Broadcast via OKX API
  let orderId: string | undefined;
  try {
    const res = await broadcastTransaction({
      chain: "solana",
      signedTx,
      address: userAddress,
      enableMevProtection: options?.enableMevProtection,
      jitoSignedTx: options?.jitoSignedTx,
    });

    if (res.ok && res.data) {
      orderId = (res.data as any).orderId;
    } else {
      // RPC fallback
      return broadcastViaRpc(signedTx);
    }
  } catch {
    // RPC fallback
    return broadcastViaRpc(signedTx);
  }

  // Track via order ID
  if (orderId) {
    try {
      const res = await trackTransactionByOrderId({ orderId, chain: "solana", address: userAddress });
      if (res.ok && res.data) {
        const orders = (res.data as any)?.orders || [];
        if (orders.length > 0) {
          const tx = orders[0];
          if (tx.txStatus === "2") {
            return { txHash: tx.txHash, orderId, success: true };
          } else if (tx.txStatus === "3") {
            return { orderId, success: false, error: tx.failReason || "交易失败" };
          }
        }
      }
    } catch { /* continue */ }
  }

  return { orderId, success: true }; // broadcast succeeded, tracking may still be pending
}

/** Direct RPC broadcast fallback */
async function broadcastViaRpc(signedTx: string): Promise<{
  txHash?: string; success: boolean; error?: string;
}> {
  try {
    const conn = getConnection();
    const txBytes = base58.decode(signedTx);
    const txHash = await conn.sendRawTransaction(txBytes, {
      skipPreflight: false,
      preflightCommitment: "processed",
      maxRetries: 3,
    });

    // Wait for confirmation
    const confirmation = await conn.confirmTransaction({
      signature: txHash,
      ...(await conn.getLatestBlockhash("confirmed")),
    }, "confirmed");

    if (confirmation.value.err) {
      return { txHash, success: false, error: JSON.stringify(confirmation.value.err) };
    }

    return { txHash, success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ═══════════════════════════════════════════
// Full swap execution flow
// ═══════════════════════════════════════════

export async function executeSwap(params: SwapParams): Promise<SwapResult> {
  const userWallet = params.userWalletAddress || process.env.SOLANA_WALLET_ADDRESS || "";

  try {
    // Step 1: Get swap quote
    console.log("[Swap] Step 1/6: Getting swap quote...");
    const quoteResult = await getSwapQuote(params);
    if (!quoteResult.ok) {
      return { success: false, error: quoteResult.error, stage: "quote" };
    }
    const swapData: any = quoteResult.data;

    // Step 2: Simulate
    console.log("[Swap] Step 2/6: Simulating transaction...");
    const simResult = await simulateSwap(swapData);
    if (!simResult.ok && !(simResult as any).confirming) {
      // Simulation failure is not fatal — log and continue
      console.warn("[Swap] Simulation warning:", simResult.error);
    }

    // Step 3: Get compute units
    console.log("[Swap] Step 3/6: Estimating compute units...");
    const { computeUnits, source } = await getComputeUnits(swapData);
    console.log(`[Swap] Compute units: ${computeUnits} (source: ${source})`);

    // Step 4: Prepare transaction
    console.log("[Swap] Step 4/6: Preparing transaction...");
    const { transaction, gasData } = await prepareTransaction(swapData, computeUnits);

    // Step 5: Sign
    console.log("[Swap] Step 5/6: Signing transaction...");
    let signedTx: string;
    try {
      signedTx = signTransaction(transaction);
    } catch (err: any) {
      return { success: false, error: `签名失败: ${err.message}`, stage: "sign" };
    }

    // Step 6: Broadcast + Track
    console.log("[Swap] Step 6/6: Broadcasting transaction...");
    const result = await broadcastAndTrack(signedTx, userWallet);

    if (result.success && result.txHash) {
      const explorerUrl = `https://solscan.io/tx/${result.txHash}`;
      return {
        success: true,
        txHash: result.txHash,
        orderId: result.orderId,
        explorerUrl,
        fromToken: {
          symbol: swapData?.fromToken?.tokenSymbol || "?",
          amount: params.amount,
        },
        toToken: {
          symbol: swapData?.toToken?.tokenSymbol || "?",
          amount: swapData?.toToken?.amount || "?",
        },
        gasData,
      };
    }

    return {
      success: false,
      orderId: result.orderId,
      error: result.error || "交易广播后未确认",
      stage: "broadcast",
      gasData,
    };
  } catch (err: any) {
    return { success: false, error: err.message, stage: "unknown" };
  }
}

// ═══════════════════════════════════════════
// Convenience: simulate only (no real tx)
// ═══════════════════════════════════════════

export async function simulateOnly(params: SwapParams): Promise<{
  success: boolean; quote?: any; simulation?: any;
  computeUnits?: number; gasData?: GasData; error?: string;
}> {
  try {
    const qr = await getSwapQuote(params);
    if (!qr.ok) return { success: false, error: qr.error };
    const swapData = qr.data as any;

    const simRes = await simulateSwap(swapData);
    const { computeUnits } = await getComputeUnits(swapData);
    const { gasData } = await prepareTransaction(swapData, computeUnits);

    return {
      success: true,
      quote: swapData,
      simulation: simRes.ok ? simRes.data : simRes.error,
      computeUnits,
      gasData,
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// ── Export helpers ──

export { getConnection, getWallet, SOLANA_CHAIN_ID, SOLANA_RPC };
