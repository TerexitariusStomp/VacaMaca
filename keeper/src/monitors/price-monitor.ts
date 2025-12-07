import { io, Socket } from "socket.io-client";
import fetch from "node-fetch";

export interface PoolData {
  id: number;
  tokenA: { contract: string; symbol: string; quantity: string };
  tokenB: { contract: string; symbol: string; quantity: string };
  fee: number;
  tickSpacing: number;
  currSlot: { sqrtPriceX64: string; tick: number };
  liquidity: string;
}

export interface PriceCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export class PriceMonitor {
  private socket: Socket | null = null;
  private poolCache: Map<number, PoolData> = new Map();
  constructor(private apiBase: string) {}

  async getPoolData(poolId: number): Promise<PoolData> {
    const res = await fetch(`${this.apiBase}/swap/pools/${poolId}`);
    const data = (await res.json()) as PoolData;
    this.poolCache.set(poolId, data);
    return data;
  }

  async getPriceHistory(poolId: number, hours: number): Promise<PriceCandle[]> {
    const resolution = 3600;
    const to = Math.floor(Date.now() / 1000);
    const from = to - hours * 3600;
    const res = await fetch(
      `${this.apiBase}/swap/pools/${poolId}/charts?resolution=${resolution}&from=${from}&to=${to}`
    );
    return (await res.json()) as PriceCandle[];
  }

  subscribeToPool(poolId: number, callback: (data: any) => void): void {
    if (!this.socket) {
      this.socket = io(this.apiBase.replace("/api/v2", ""));
    }
    this.socket.emit("subscribe", { room: "ticker", params: { market: poolId } });
    this.socket.on("tick", callback);
  }

  unsubscribe(): void {
    this.socket?.disconnect();
    this.socket = null;
  }
}
