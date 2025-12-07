import { Session } from "@wharfkit/session";
import { WalletPluginPrivateKey } from "@wharfkit/wallet-plugin-privatekey";
import { CHAINS } from "./config";
import { PriceMonitor } from "./monitors/price-monitor";
import { PositionMonitor } from "./monitors/position-monitor";
import { ResourceManager } from "./executor/resource-manager";
import { MetricsCollector } from "./utils/metrics";
import { AlertManager } from "./utils/alerts";
import { loadStrategy, executeStrategy } from "./executor/strategy-executor";
import { Rebalancer } from "./services/rebalancer";
import { Compounder } from "./services/compounder";
import { logger } from "./utils/logger";

const keeperKey = process.env.KEEPER_PRIVATE_KEY || "";
const intervalMs = Number(process.env.KEEPER_POLL_INTERVAL_MS || 10000);

if (!keeperKey) {
  logger.error("KEEPER_PRIVATE_KEY not set; exiting.");
  process.exit(1);
}

async function main() {
  const sessions = new Map<string, Session>();
  const priceMonitors = new Map<string, PriceMonitor>();
  const positionMonitors = new Map<string, PositionMonitor>();
  const rm = new ResourceManager();
  const metrics = new MetricsCollector();
  const alerts = new AlertManager();
  const rebalancer = new Rebalancer(rm);
  const compounder = new Compounder(rm);

  for (const [chain, cfg] of Object.entries(CHAINS)) {
    const session = new Session({
      chain: { id: cfg.chainId, url: cfg.rpcEndpoint },
      actor: "keeperacct11",
      permission: "active",
      walletPlugin: new WalletPluginPrivateKey(keeperKey)
    });
    sessions.set(chain, session);
    priceMonitors.set(chain, new PriceMonitor(cfg.alcorApiBase));
    positionMonitors.set(chain, new PositionMonitor(cfg.rpcEndpoint, cfg.vaultContracts));
  }

  logger.info("keeper loop starting");
  while (true) {
    for (const [chain, session] of sessions) {
      const cfg = CHAINS[chain];
      const pm = priceMonitors.get(chain)!;
      const posm = positionMonitors.get(chain)!;
      for (const vault of cfg.vaultContracts) {
        try {
          // Minimal state pulls
          const pool = await pm.getPoolData(0);
          const positions = await posm.getPositions(vault);
          const context = {
            currentTick: pool.currSlot.tick,
            sqrtPriceX64: pool.currSlot.sqrtPriceX64,
            positions,
            totalAmount0: "0",
            totalAmount1: "0",
            poolFee: pool.fee,
            tickSpacing: pool.tickSpacing,
            lastRebalanceTime: 0,
            blockTime: Math.floor(Date.now() / 1000)
          };
          const strategy = await loadStrategy("dynamic");
          strategy.initialize('{"rangeWidthPercent":10,"rebalanceThresholdPercent":5,"volatilityWindow":24,"volatilityMultiplier":2}');
          const res = executeStrategy(strategy, context, []);
          if (res.action === "rebalance") {
            await rebalancer.execute(session, vault, res.tickLower, res.tickUpper, res.positionsToClose || []);
            metrics.recordRebalance(chain, vault);
          }
        } catch (err) {
          alerts.sendAlert("error", `processing ${chain}/${vault}`, err);
        }
      }
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

main().catch((e) => {
  logger.error("keeper failed", e);
  process.exit(1);
});
