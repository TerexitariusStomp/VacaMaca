export function initialize(_: string): void {}
export function execute(contextJson: string, _priceDataJson: string): string {
  const ctx = JSON.parse(contextJson);
  return JSON.stringify({
    action: "rebalance",
    tickLower: ctx.currentTick - ctx.tickSpacing,
    tickUpper: ctx.currentTick + ctx.tickSpacing,
    positionsToClose: (ctx.positions || []).map((p: any) => p.id || 0)
  });
}
