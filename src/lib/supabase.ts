import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Client-side (anon key, RLS enforced)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Server-side (service role, full access)
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// ── User operations ──

export async function upsertUser(email: string, walletAddress?: string) {
  const { data, error } = await supabaseAdmin
    .from("users")
    .upsert({ email, wallet_address: walletAddress, last_login: new Date().toISOString() }, { onConflict: "email" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getUserByEmail(email: string) {
  const { data } = await supabaseAdmin
    .from("users")
    .select("*")
    .eq("email", email)
    .single();
  return data;
}

// ── Transaction operations ──

export async function saveTransaction(params: {
  userId: string;
  txHash: string;
  type: string;
  chain: string;
  fromToken: string;
  toToken: string;
  amount: string;
  valueUsd: number;
}) {
  const { data, error } = await supabaseAdmin
    .from("transactions")
    .insert(params)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getUserTransactions(userId: string, limit = 20) {
  const { data } = await supabaseAdmin
    .from("transactions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data || [];
}

// ── Chat History ──

export async function saveMessage(params: {
  userId: string;
  agentId: string;
  role: "user" | "assistant";
  content: any[];
}) {
  const { data, error } = await supabaseAdmin
    .from("messages")
    .insert(params)
    .select()
    .single();
  if (error) console.warn("saveMessage error:", error.message);
  return data;
}

export async function getChatHistory(userId: string, agentId: string, limit = 20) {
  const { data } = await supabaseAdmin
    .from("messages")
    .select("*")
    .eq("user_id", userId)
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data || []).reverse();
}

// ── Agent Memory ──

export async function saveAgentMemory(params: {
  agentId: string;
  userId: string;
  type: string;
  content: string;
}) {
  const { error } = await supabaseAdmin
    .from("agent_memory")
    .insert(params);
  if (error) console.warn("saveAgentMemory error:", error.message);
}

export async function getAgentMemory(agentId: string, userId: string, limit = 10) {
  const { data } = await supabaseAdmin
    .from("agent_memory")
    .select("*")
    .eq("agent_id", agentId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data || [];
}

// ── Community signals ──

export async function saveSignal(params: {
  userId: string;
  tokenSymbol: string;
  tokenAddress: string;
  chain: string;
  direction: string;
  message: string;
}) {
  const { data, error } = await supabaseAdmin
    .from("community_signals")
    .insert(params)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ── System event logging ──

export async function logEvent(params: {
  eventType: string;
  agentId?: string;
  userId?: string;
  metadata?: Record<string, any>;
}) {
  try {
    await supabaseAdmin.from("system_logs").insert({
      event_type: params.eventType,
      agent_id: params.agentId,
      user_id: params.userId,
      metadata: params.metadata,
    });
  } catch {
    // Don't let logging break the app
  }
}

export async function getCommunitySignals(limit = 20) {
  const { data } = await supabaseAdmin
    .from("community_signals")
    .select("*, users(email)")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data || [];
}
