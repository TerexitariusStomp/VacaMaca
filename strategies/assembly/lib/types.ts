export interface ExecutionContext {
  currentTick: i32;
  sqrtPriceX64: string;
  positions: Position[];
  totalAmount0: string;
  totalAmount1: string;
  poolFee: i32;
  tickSpacing: i32;
  lastRebalanceTime: i32;
  blockTime: i32;
}

export interface Position {
  id: i32;
  tickLower: i32;
  tickUpper: i32;
  liquidity: string;
}

export interface PriceCandle {
  timestamp: i32;
  open: f64;
  high: f64;
  low: f64;
  close: f64;
  volume: f64;
}
