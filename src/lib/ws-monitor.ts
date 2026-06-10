import { getWsClient, WS_CHANNELS } from "./okx-api";

// Chain index for chain name lookup
const CHAIN_INDEX_TO_NAME: Record<string, string> = {
  "1": "Ethereum", "501": "Solana", "8453": "Base",
  "56": "BSC", "42161": "Arbitrum", "137": "Polygon", "196": "XLayer",
};

export interface MonitorEvent {
  type: "signal" | "new_token" | "big_trade" | "price_alert" | "meme";
  chain: string;
  chainName: string;
  data: Record<string, unknown>;
  timestamp: string;
}

type MonitorCallback = (event: MonitorEvent) => void;

class WsMonitor {
  private ws = getWsClient();
  private callbacks: MonitorCallback[] = [];
  private started = false;

  onEvent(cb: MonitorCallback): void { this.callbacks.push(cb); }

  private emit(ev: MonitorEvent): void {
    for (const cb of this.callbacks) cb(ev);
  }

  start(chains: string[] = ["501"]): void {
    if (this.started) return;
    this.started = true;

    this.ws.on("connected", () => {
      for (const chain of chains) {
        // 聪明钱信号
        this.ws.subscribe(WS_CHANNELS.SIGNAL, chain);
        // Meme 新币上线
        this.ws.subscribe(WS_CHANNELS.MEME_NEW, chain);
        // Meme 实时指标
        this.ws.subscribe(WS_CHANNELS.MEME_METRICS, chain);
        // KOL/聪明钱 交易
        this.ws.subscribe(WS_CHANNELS.TRACKER_KOL, chain);
      }
      console.log(`[WS Monitor] Subscribed to ${chains.join(",")} — signal + new-tokens + metrics + KOL`);
    });

    this.ws.on(WS_CHANNELS.SIGNAL, (d: any) => {
      this.emit({
        type: "signal",
        chain: d.chainIndex || "",
        chainName: CHAIN_INDEX_TO_NAME[d.chainIndex] || d.chainIndex,
        data: {
          tokenSymbol: d.tokenSymbol || d.token?.tokenSymbol,
          tokenAddress: d.tokenContractAddress || d.token?.tokenContractAddress,
          amountUsd: d.amountUsd,
          walletType: d.walletType === "1" ? "Smart Money" : d.walletType === "2" ? "KOL" : d.walletType === "3" ? "Whale" : "未知",
          soldRatioPercent: d.soldRatioPercent,
          walletCount: d.triggerWalletCount,
          price: d.price,
        },
        timestamp: d.timestamp || new Date().toISOString(),
      });
    });

    this.ws.on(WS_CHANNELS.MEME_NEW, (d: any) => {
      this.emit({
        type: "new_token",
        chain: d.chainIndex || "",
        chainName: CHAIN_INDEX_TO_NAME[d.chainIndex] || d.chainIndex,
        data: {
          tokenSymbol: d.tokenSymbol,
          tokenName: d.tokenName,
          tokenAddress: d.tokenContractAddress,
          marketCap: d.marketCap,
          liquidity: d.liquidity,
          price: d.price,
          holders: d.holders,
          protocol: d.protocolName,
        },
        timestamp: d.time || new Date().toISOString(),
      });
    });

    this.ws.on(WS_CHANNELS.TRACKER_KOL, (d: any) => {
      const trackerLabel = Array.isArray(d.trackerType) && d.trackerType.includes(1) ? "Smart Money" : "KOL";
      this.emit({
        type: "big_trade",
        chain: d.baseTokenChainIndex || d.chainIndex || "",
        chainName: CHAIN_INDEX_TO_NAME[d.baseTokenChainIndex] || d.baseTokenChainIndex,
        data: {
          walletAddress: d.walletAddress,
          tokenSymbol: d.baseTokenSymbol || d.tokenSymbol,
          tokenAddress: d.baseTokenContractAddress || d.tokenContractAddress,
          tradeType: d.tradeType === "1" ? "买入" : "卖出",
          amountUsd: d.quoteTokenAmount || d.amountUsd,
          price: d.tradePrice || d.price,
          marketCap: d.marketCap,
          txHash: d.txHash,
          trackerType: trackerLabel,
        },
        timestamp: d.tradeTime ? new Date(Number(d.tradeTime)).toISOString() : new Date().toISOString(),
      });
    });

    this.ws.connect();
    console.log("[WS Monitor] Started");
  }

  stop(): void {
    this.ws.disconnect();
    this.started = false;
    console.log("[WS Monitor] Stopped");
  }
}

let _monitor: WsMonitor | null = null;

export function getMonitor(): WsMonitor {
  if (!_monitor) _monitor = new WsMonitor();
  return _monitor;
}
