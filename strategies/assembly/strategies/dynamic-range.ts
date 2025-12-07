// Simplified dynamic range strategy stub
import { JSON } from "assemblyscript-json";
import { ExecutionContext, Position, PriceCandle } from "../lib/types";
import { calculateVolatility } from "../lib/indicators";
import { priceToTick, roundToTickSpacing, sqrtPriceToPrice } from "../lib/math";

let rangeWidth: f64 = 0.1;
let rebalanceThreshold: f64 = 0.05;
let volWindow: i32 = 24;
let volMultiplier: f64 = 2.0;

export function config(): string {
  return `{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Dynamic Range Strategy",
    "type": "object",
    "properties": {
      "rangeWidthPercent": { "type": "number", "default": 10 },
      "rebalanceThresholdPercent": { "type": "number", "default": 5 },
      "volatilityWindow": { "type": "integer", "default": 24 },
      "volatilityMultiplier": { "type": "number", "default": 2.0 }
    },
    "required": ["rangeWidthPercent", "rebalanceThresholdPercent"]
  }`;
}

export function initialize(configJson: string): void {
  const parsed = <JSON.Obj>JSON.parse(configJson);
  rangeWidth = parsed.getFloat("rangeWidthPercent")!._num / 100;
  rebalanceThreshold = parsed.getFloat("rebalanceThresholdPercent")!._num / 100;
  volWindow = i32(parsed.getInteger("volatilityWindow")!._num);
  volMultiplier = parsed.getFloat("volatilityMultiplier")!._num;
}

export function execute(contextJson: string, priceDataJson: string): string {
  const ctx = parseContext(contextJson);
  const candles = parseCandles(priceDataJson);
  if (ctx.positions.length == 0) {
    return JSON.stringify({ action: "none", reason: "no positions" });
  }
  const currentPrice = sqrtPriceToPrice(ctx.sqrtPriceX64);
  const positionCenter = getPositionCenter(ctx.positions[0]);
  const deviation = Math.abs(currentPrice - positionCenter) / positionCenter;
  if (deviation < rebalanceThreshold) {
    return JSON.stringify({ action: "none", reason: "within threshold" });
  }
  const volatility = calculateVolatility(candles, volWindow);
  const adjustedWidth = rangeWidth * (1 + volatility * volMultiplier);
  const newTickLower = priceToTick(currentPrice * (1 - adjustedWidth / 2));
  const newTickUpper = priceToTick(currentPrice * (1 + adjustedWidth / 2));
  const roundedLower = roundToTickSpacing(newTickLower, ctx.tickSpacing);
  const roundedUpper = roundToTickSpacing(newTickUpper, ctx.tickSpacing);
  return JSON.stringify({
    action: "rebalance",
    tickLower: roundedLower,
    tickUpper: roundedUpper,
    positionsToClose: ctx.positions.map< i32 >((p: Position) => p.id),
    metadata: { currentPrice, volatility, adjustedWidth, deviation }
  });
}

function parseContext(json: string): ExecutionContext {
  const obj = <JSON.Obj>JSON.parse(json);
  const positionsArr = (<JSON.Arr>obj.getArr("positions")).valueOf();
  const positions = new Array<Position>(positionsArr.length);
  for (let i = 0; i < positionsArr.length; i++) {
    const p = <JSON.Obj>positionsArr[i];
    const pos = new Position();
    pos.id = i32(p.getInteger("id")!._num);
    pos.tickLower = i32(p.getInteger("tickLower")!._num);
    pos.tickUpper = i32(p.getInteger("tickUpper")!._num);
    pos.liquidity = p.getString("liquidity")!.toString();
    positions[i] = pos;
  }
  const ctx = new ExecutionContext();
  ctx.currentTick = i32(obj.getInteger("currentTick")!._num);
  ctx.sqrtPriceX64 = obj.getString("sqrtPriceX64")!.toString();
  ctx.positions = positions;
  ctx.totalAmount0 = obj.getString("totalAmount0")!.toString();
  ctx.totalAmount1 = obj.getString("totalAmount1")!.toString();
  ctx.poolFee = i32(obj.getInteger("poolFee")!._num);
  ctx.tickSpacing = i32(obj.getInteger("tickSpacing")!._num);
  ctx.lastRebalanceTime = i32(obj.getInteger("lastRebalanceTime")!._num);
  ctx.blockTime = i32(obj.getInteger("blockTime")!._num);
  return ctx;
}

function parseCandles(json: string): PriceCandle[] {
  const arr = (<JSON.Arr>JSON.parse(json)).valueOf();
  const candles = new Array<PriceCandle>(arr.length);
  for (let i = 0; i < arr.length; i++) {
    const c = <JSON.Obj>arr[i];
    const candle = new PriceCandle();
    candle.timestamp = i32(c.getInteger("timestamp")!._num);
    candle.open = c.getFloat("open")!._num;
    candle.high = c.getFloat("high")!._num;
    candle.low = c.getFloat("low")!._num;
    candle.close = c.getFloat("close")!._num;
    candle.volume = c.getFloat("volume")!._num;
    candles[i] = candle;
  }
  return candles;
}

function getPositionCenter(pos: Position): f64 {
  return (pos.tickLower + pos.tickUpper) / 2.0;
}
