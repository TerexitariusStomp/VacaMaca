export class MetricsCollector {
  recordRebalance(chain: string, vault: string): void {
    console.log(`metric rebalance ${chain} ${vault}`);
  }
  recordCompound(chain: string, vault: string): void {
    console.log(`metric compound ${chain} ${vault}`);
  }
}
