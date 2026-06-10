import {
  Connection, Keypair, VersionedTransaction, TransactionInstruction,
  TransactionMessage, PublicKey, AddressLookupTableAccount,
} from "@solana/web3.js";
import base58 from "bs58";
import { swapInstruction } from "../okx-api";
import type { CliResult } from "@/types/tools";

const SOLANA_RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

let _connection: Connection | null = null;
function getConnection(): Connection {
  if (!_connection) _connection = new Connection(SOLANA_RPC, "confirmed");
  return _connection;
}

// ── Types ──

export interface SwapInstructionParams {
  fromTokenAddress: string;
  toTokenAddress: string;
  amount: string;
  userWalletAddress: string;
  slippagePercent: string;
  feePercent?: string;
  autoSlippage?: boolean;
  maxAutoSlippagePercent?: string;
  computeUnitPrice?: string;
  computeUnitLimit?: string;
}

export interface InstructionBuildResult {
  transaction: VersionedTransaction;
  blockhash: string;
  lastValidBlockHeight: number;
}

// ═══════════════════════════════════════════
// Step 1: Fetch raw instructions from DEX
// ═══════════════════════════════════════════

export async function fetchSwapInstructions(params: SwapInstructionParams): Promise<CliResult> {
  return swapInstruction({
    chain: "solana",
    amount: params.amount,
    fromTokenAddress: params.fromTokenAddress,
    toTokenAddress: params.toTokenAddress,
    userWalletAddress: params.userWalletAddress,
    slippagePercent: params.slippagePercent,
    feePercent: params.feePercent,
    autoSlippage: params.autoSlippage,
    maxAutoSlippagePercent: params.maxAutoSlippagePercent,
    computeUnitPrice: params.computeUnitPrice,
    computeUnitLimit: params.computeUnitLimit,
  });
}

// ═══════════════════════════════════════════
// Step 2: Convert DEX instructions to Solana format
// ═══════════════════════════════════════════

interface DexInstruction {
  programId: string;
  accounts: Array<{ pubkey: string; isSigner: boolean; isWritable: boolean }>;
  data: string; // base64
}

export function createTransactionInstruction(raw: DexInstruction): TransactionInstruction {
  return new TransactionInstruction({
    programId: new PublicKey(raw.programId),
    keys: raw.accounts.map((key) => ({
      pubkey: new PublicKey(key.pubkey),
      isSigner: key.isSigner,
      isWritable: key.isWritable,
    })),
    data: Buffer.from(raw.data, "base64"),
  });
}

// ═══════════════════════════════════════════
// Step 3: Load address lookup tables
// ═══════════════════════════════════════════

export async function loadLookupTables(
  addresses: string[],
): Promise<AddressLookupTableAccount[]> {
  const conn = getConnection();
  const unique = Array.from(new Set(addresses));
  if (!unique.length) return [];

  const accounts = await Promise.all(
    unique.map(async (addr) => {
      const pubkey = new PublicKey(addr);
      const account = await conn.getAddressLookupTable(pubkey).then((r) => r.value);
      if (!account) throw new Error(`无法获取查找表 ${addr}`);
      return account;
    }),
  );

  return accounts;
}

// ═══════════════════════════════════════════
// Step 4: Build versioned transaction
// ═══════════════════════════════════════════

export async function buildSwapTransaction(
  instructions: TransactionInstruction[],
  lookupTables: AddressLookupTableAccount[],
  walletPubkey: PublicKey,
): Promise<InstructionBuildResult> {
  const conn = getConnection();
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("finalized");

  const message = new TransactionMessage({
    payerKey: walletPubkey,
    recentBlockhash: blockhash,
    instructions,
  }).compileToV0Message(lookupTables);

  const transaction = new VersionedTransaction(message);

  // Simulate first to catch errors
  const sim = await conn.simulateTransaction(transaction);
  if (sim.value.err) {
    throw new Error(`交易模拟失败: ${JSON.stringify(sim.value.err)}`);
  }

  return { transaction, blockhash, lastValidBlockHeight };
}

// ═══════════════════════════════════════════
// Step 5: Sign
// ═══════════════════════════════════════════

export function signBuiltTransaction(
  transaction: VersionedTransaction,
  wallet: Keypair,
): void {
  transaction.sign([wallet]);
}

// ═══════════════════════════════════════════
// Step 6: Send + confirm
// ═══════════════════════════════════════════

export async function sendAndConfirm(
  transaction: VersionedTransaction,
  blockhash: string,
  lastValidBlockHeight: number,
): Promise<string> {
  const conn = getConnection();

  const txId = await conn.sendRawTransaction(transaction.serialize(), {
    skipPreflight: false,
    maxRetries: 5,
  });

  await conn.confirmTransaction({
    signature: txId,
    blockhash,
    lastValidBlockHeight,
  }, "confirmed");

  return txId;
}

// ═══════════════════════════════════════════
// Full flow: fetch → build → sign → send
// ═══════════════════════════════════════════

export async function executeSwapInstruction(params: SwapInstructionParams): Promise<{
  success: boolean; txId?: string; explorerUrl?: string; error?: string;
}> {
  try {
    // Step 1: Fetch instructions
    const res = await fetchSwapInstructions(params);
    if (!res.ok) return { success: false, error: res.error };

    const data = res.data as any;
    const instructionLists: DexInstruction[] = data?.instructionLists || [];
    const lookupTableAddrs: string[] = data?.addressLookupTableAccount || [];

    if (!instructionLists.length) {
      return { success: false, error: "DEX 返回了空的指令列表" };
    }

    // Step 2: Convert to Solana instructions
    const instructions = instructionLists.map(createTransactionInstruction);

    // Step 3: Load lookup tables
    const lookupTables = await loadLookupTables(lookupTableAddrs);

    // Step 4: Build transaction
    const walletKey = new PublicKey(params.userWalletAddress || process.env.SOLANA_WALLET_ADDRESS!);
    const { transaction, blockhash, lastValidBlockHeight } = await buildSwapTransaction(
      instructions, lookupTables, walletKey,
    );

    // Step 5: Sign
    const pk = process.env.SOLANA_PRIVATE_KEY;
    if (!pk) return { success: false, error: "未配置 SOLANA_PRIVATE_KEY" };
    const wallet = Keypair.fromSecretKey(base58.decode(pk));
    signBuiltTransaction(transaction, wallet);

    // Step 6: Send
    const txId = await sendAndConfirm(transaction, blockhash, lastValidBlockHeight);

    return {
      success: true,
      txId,
      explorerUrl: `https://solscan.io/tx/${txId}`,
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
