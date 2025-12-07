export function sqrtPriceX64ToPrice(sqrtPriceX64: string, decimals0 = 4, decimals1 = 4): number {
  const q64 = BigInt(sqrtPriceX64);
  const ratio = Number(q64) / Math.pow(2, 64);
  const price = ratio * ratio;
  const scale = Math.pow(10, decimals1 - decimals0);
  return price * scale;
}

export function roundToTickSpacing(tick: number, spacing: number): number {
  return Math.floor(tick / spacing) * spacing;
}
