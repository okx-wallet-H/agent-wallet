"use client";

import { useState, useEffect, useCallback } from "react";
import { publicClient, CONTRACT_ADDRESS, GATEWAY_ABI } from "@/lib/gateway/wagmi-config";
import {
  Wallet, Copy, Check, Zap, TrendingUp, BarChart3, Newspaper,
  Shield, Layers, Cpu, Play, RefreshCw, Key, Activity, ExternalLink, LogOut,
} from "lucide-react";

// ═══════════════════════════════════════════
// API Playground
// ═══════════════════════════════════════════

const GATEWAY_BASE = typeof window !== "undefined" ? window.location.origin : "";
const ENDPOINTS = [
  { method: "GET", path: "/api/gateway/v1/token/solana/So11111111111111111111111111111111111111112", desc: "代币全景 — wSOL" },
  { method: "GET", path: "/api/gateway/v1/market/solana", desc: "市场扫描 — Solana 热门" },
  { method: "GET", path: "/api/gateway/v1/kline/solana/So11111111111111111111111111111111111111112?bar=1H&limit=3", desc: "K线 — wSOL 1H" },
  { method: "GET", path: "/api/gateway/v1/news?query=BTC&limit=3", desc: "资讯 — BTC" },
];

function ApiPlayground() {
  const [active, setActive] = useState(0);
  const [resp, setResp] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const ep = ENDPOINTS[active];
  const curlCmd = `curl -s -H "x-api-key: YOUR_KEY" "${GATEWAY_BASE}${ep.path}" | jq`;

  const test = async () => {
    setLoading(true); setResp(null);
    const start = Date.now();
    try {
      const r = await fetch(GATEWAY_BASE + ep.path, { headers: { "x-api-key": "gw-dev-key-001" } });
      const d = await r.json();
      setResp({ code: r.status, ms: Date.now() - start, data: d });
    } catch (e: any) {
      setResp({ code: 500, ms: Date.now() - start, error: e.message });
    }
    setLoading(false);
  };

  return (
    <div className="bg-[#0d0d14] rounded-xl border border-white/5 overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2 bg-white/[0.02] border-b border-white/5 overflow-x-auto">
        {ENDPOINTS.map((e, i) => (
          <button key={i} onClick={() => { setActive(i); setResp(null); }}
            className={`shrink-0 px-3 py-1.5 rounded text-xs transition-colors ${i === active ? "bg-yellow-400/10 text-yellow-400 border border-yellow-400/20" : "text-gray-500 hover:text-white"}`}>
            {e.desc.split("—")[0].trim()}
          </button>
        ))}
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono bg-green-400/10 text-green-400">{ep.method}</span>
            <span className="text-sm text-gray-400 font-mono truncate max-w-[300px]">{ep.path}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={() => { navigator.clipboard.writeText(curlCmd); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-white">
              {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />} {copied ? "已复制" : "curl"}
            </button>
            <button onClick={test} disabled={loading}
              className="flex items-center gap-1 px-3 py-1.5 bg-yellow-400 text-black rounded text-xs font-bold hover:bg-yellow-300 disabled:opacity-50">
              {loading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />} 试调
            </button>
          </div>
        </div>
        {resp ? (
          <>
            <div className="flex items-center gap-3 text-xs text-gray-500 mb-2">
              <span className={resp.code === 200 ? "text-green-400" : "text-red-400"}>HTTP {resp.code}</span>
              <span>{resp.ms}ms</span>
              <span className="text-gray-600">Powered by OKX DEX</span>
            </div>
            <pre className="bg-black/50 rounded-lg p-3 text-xs text-gray-300 overflow-x-auto max-h-72 font-mono leading-relaxed">
              {JSON.stringify(resp.error ? { error: resp.error } : resp.data, null, 2).slice(0, 2500)}
            </pre>
          </>
        ) : (
          <div className="py-10 text-center text-gray-600 text-sm">点击"试调"发送真实请求 → 返回行情数据</div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// Wallet Section
// ═══════════════════════════════════════════

function WalletSection() {
  const [address, setAddress] = useState<string | null>(null);
  const [keyData, setKeyData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const ethereum = typeof window !== "undefined" ? (window as any).ethereum : null;

  // Auto-detect connected wallet
  useEffect(() => {
    if (!ethereum) return;
    ethereum.request({ method: "eth_accounts" }).then((addrs: string[]) => {
      if (addrs.length > 0) { setAddress(addrs[0]); fetchKey(addrs[0]); }
    }).catch(() => {});
  }, []);

  const fetchKey = async (addr: string) => {
    try {
      const result = await (publicClient.readContract as any)({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: GATEWAY_ABI,
        functionName: "getKey",
        args: [addr as `0x${string}`],
      });
      setKeyData(result);
    } catch { setKeyData(null); }
  };

  const connect = async () => {
    if (!ethereum) return alert("未检测到钱包，请安装 MetaMask 或 OKX Wallet");
    try {
      const addrs = await ethereum.request({ method: "eth_requestAccounts" });
      setAddress(addrs[0]);
      fetchKey(addrs[0]);
    } catch (e: any) { alert("连接失败: " + e.message); }
  };

  const disconnect = () => { setAddress(null); setKeyData(null); };

  const claimFree = async () => {
    if (!ethereum || !address) return;
    setLoading(true);
    try {
      const { writeContract } = await import("viem/actions");
      const { createWalletClient, custom } = await import("viem");
      const { xLayer } = await import("viem/chains");
      const wc = createWalletClient({ chain: xLayer, transport: custom(ethereum) });
      const hash = await writeContract(wc, {
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: GATEWAY_ABI,
        functionName: "claimFree",
        account: address as `0x${string}`,
      });
      alert("交易已发送: " + hash);
    } catch (e: any) { alert("失败: " + e.message); }
    setLoading(false);
  };

  const purchasePro = async () => {
    if (!ethereum || !address) return;
    setLoading(true);
    try {
      const { writeContract } = await import("viem/actions");
      const { createWalletClient, custom } = await import("viem");
      const { xLayer } = await import("viem/chains");
      const wc = createWalletClient({ chain: xLayer, transport: custom(ethereum) });
      const hash = await writeContract(wc, {
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: GATEWAY_ABI,
        functionName: "purchaseWithUSDG",
        account: address as `0x${string}`,
      });
      alert("交易已发送: " + hash);
    } catch (e: any) { alert("失败: " + e.message); }
    setLoading(false);
  };

  const planNames = ["Free", "Pro", "Enterprise"];
  const [key, plan, , expiresAt, active] = (keyData as any) || [0, 0, 0, 0, false];
  const hasKey = key > 0 && active;

  return (
    <div className="bg-[#0d0d14] rounded-xl border border-white/5 p-6">
      {!address ? (
        <div className="text-center py-8">
          <Wallet className="w-12 h-12 mx-auto mb-4 text-gray-600" />
          <h3 className="text-lg font-semibold mb-2">连接钱包开始</h3>
          <p className="text-gray-500 text-sm mb-6">连接 X Layer 钱包购买和管理 API Key</p>
          <button onClick={connect} className="inline-flex items-center gap-2 px-6 py-3 bg-yellow-400 text-black font-semibold rounded-lg hover:bg-yellow-300 transition-colors">
            <Wallet className="w-4 h-4" /> 连接钱包
          </button>
          {!ethereum && <p className="text-xs text-gray-600 mt-3">未检测到钱包插件</p>}
        </div>
      ) : hasKey ? (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Key className="w-5 h-5 text-yellow-400" />
              <span className="font-semibold">{planNames[Number(plan)]} Key</span>
              <span className="px-2 py-0.5 rounded text-xs bg-green-400/10 text-green-400">活跃</span>
            </div>
            <button onClick={disconnect} className="text-xs text-gray-500 hover:text-white flex items-center gap-1">
              <LogOut className="w-3 h-3" /> 断开
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm text-gray-400 mb-4">
            <div><span className="text-gray-600">Token ID</span><br /><span className="text-white">#{String(key)}</span></div>
            <div><span className="text-gray-600">过期</span><br /><span className="text-white">{Number(expiresAt) > 1e12 ? "永久" : new Date(Number(expiresAt) * 1000).toLocaleDateString("zh-CN")}</span></div>
          </div>
          <div className="p-3 bg-yellow-400/5 rounded-lg border border-yellow-400/10">
            <p className="text-xs text-gray-500 mb-1">你的 API Key（钱包地址）</p>
            <code className="text-sm text-yellow-400 font-mono break-all">{address}</code>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-400" />
              <span className="text-sm text-gray-400 font-mono">{address.slice(0, 6)}...{address.slice(-4)}</span>
            </div>
            <button onClick={disconnect} className="text-xs text-gray-500 hover:text-white flex items-center gap-1">
              <LogOut className="w-3 h-3" /> 断开
            </button>
          </div>
          <p className="text-center text-gray-500 text-sm mb-4">你还没有 API Key</p>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={claimFree} disabled={loading}
              className="p-4 rounded-lg bg-white/[0.02] border border-white/5 hover:border-yellow-400/30 transition-all text-center disabled:opacity-50">
              <div className="text-lg font-bold mb-1">Free</div>
              <div className="text-xs text-gray-500 mb-2">10次/分钟</div>
              <div className="text-xs text-yellow-400">免费领取</div>
            </button>
            <button onClick={purchasePro} disabled={loading}
              className="p-4 rounded-lg bg-yellow-400/5 border border-yellow-400/30 hover:bg-yellow-400/10 transition-all text-center disabled:opacity-50">
              <div className="text-lg font-bold mb-1">Pro</div>
              <div className="text-xs text-gray-500 mb-2">60次/分钟</div>
              <div className="text-xs text-yellow-400">$99 USDG/月</div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════

const FEATURES = [
  { icon: Zap, title: "代币全景", desc: "价格、情绪、风险、信号、大户动向，一个请求全部返回。", color: "text-yellow-400" },
  { icon: TrendingUp, title: "市场扫描", desc: "热门代币排行、聪明钱实时信号、牛人榜 PnL。", color: "text-emerald-400" },
  { icon: BarChart3, title: "K 线数据", desc: "多周期 OHLCV，直接喂 TradingView / 自绘图表。", color: "text-sky-400" },
  { icon: Newspaper, title: "币圈资讯", desc: "跨平台聚合快讯，按代币/关键词搜索。", color: "text-violet-400" },
];

export default function GatewayPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] text-gray-100">
      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 bg-[#0a0a0f]/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-bold text-lg tracking-tight">
            <span className="text-yellow-400">H-Signal</span>行情网关
          </span>
          <div className="flex items-center gap-4 text-sm text-gray-400">
            <a href="#playground" className="hover:text-white transition-colors">在线体验</a>
            <a href="#purchase" className="hover:text-white transition-colors">获取 Key</a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-28 pb-12 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 text-xs mb-6">
            <Activity className="w-3 h-3" /> 20+ 链 · 500+ DEX · X Layer 链上支付
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-none mb-4">
            一个 Key<br /><span className="text-yellow-400">全链行情</span>
          </h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto mb-6">
            X Layer 链上购买，一行 curl 拿全链数据。
          </p>
          <div className="flex gap-3 justify-center">
            <a href="#purchase" className="inline-flex items-center gap-2 px-6 py-3 bg-yellow-400 text-black font-semibold rounded-lg hover:bg-yellow-300 transition-colors">
              获取 Key <ExternalLink className="w-4 h-4" />
            </a>
            <a href="#playground" className="inline-flex items-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-colors">
              在线体验 <Play className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Playground */}
      <section id="playground" className="py-12 px-4 bg-[#0d0d14]">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-2">在线体验 API</h2>
          <p className="text-gray-500 text-center mb-8">选择接口 → 点击试调 → 看到真实行情数据</p>
          <ApiPlayground />
        </div>
      </section>

      {/* Features */}
      <section className="py-12 px-4">
        <div className="max-w-5xl mx-auto">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="p-5 rounded-xl bg-[#12121a] border border-white/5 hover:border-white/10 transition-all">
                <f.icon className={`w-6 h-6 mb-3 ${f.color}`} />
                <h3 className="font-semibold mb-1">{f.title}</h3>
                <p className="text-gray-500 text-xs leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Purchase */}
      <section id="purchase" className="py-12 px-4 bg-[#0d0d14]">
        <div className="max-w-lg mx-auto">
          <h2 className="text-2xl font-bold text-center mb-2">获取你的 API Key</h2>
          <p className="text-gray-500 text-center mb-8">连接钱包 → 选择套餐 → 链上支付 → 即时开通</p>
          <WalletSection />
        </div>
      </section>

      {/* Why us */}
      <section className="py-12 px-4">
        <div className="max-w-5xl mx-auto">
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              { icon: Shield, title: "零签名复杂度", desc: "x-api-key 头鉴权，不需要拼接 HmacSHA256 签名" },
              { icon: Layers, title: "一枪聚合", desc: "内部并发调多个 API，你只拿一个扁平 JSON" },
              { icon: Cpu, title: "全链覆盖", desc: "EVM·Solana·Sui·TON，一个 Key 跨所有链" },
            ].map((item) => (
              <div key={item.title} className="p-6 rounded-xl bg-white/[0.02] border border-white/5 text-center">
                <item.icon className="w-6 h-6 mx-auto mb-3 text-yellow-400/60" />
                <h3 className="font-semibold mb-2">{item.title}</h3>
                <p className="text-gray-500 text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-white/5 text-center text-sm text-gray-600">
        <p>H-Signal行情网关 · Powered by OKX DEX Aggregation</p>
        <p className="mt-1">
          Builder Code: <code className="text-gray-500">yf83qce657mgxsjw</code>
          &nbsp;·&nbsp; X Layer Network · 500+ DEX · 20+ Chains
        </p>
      </footer>
    </div>
  );
}
