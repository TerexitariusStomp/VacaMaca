import { PriceCandle } from "./types";

export function calculateVolatility(candles: PriceCandle[], window: i32): f64 {
  if (candles.length < window) return 0;
  const returns: f64[] = [];
  for (let i = 1; i < window && i < candles.length; i++) {
    returns.push(Math.log(candles[i].close / candles[i - 1].close));
  }
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
  return Math.sqrt(variance);
}
