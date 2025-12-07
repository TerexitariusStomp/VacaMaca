import { Session } from "@wharfkit/session";
import { sendAction } from "../executor/transaction-executor";
import { ResourceManager } from "../executor/resource-manager";

export class Rebalancer {
  constructor(private rm: ResourceManager) {}
  async execute(session: Session, vault: string, tickLower: number, tickUpper: number, positionsToClose: number[]) {
    await this.rm.ensureResources(session);
    await sendAction(session, vault, "rebalance", {
      keeper: session.actor,
      new_tick_lower: tickLower,
      new_tick_upper: tickUpper,
      positions_to_close: positionsToClose,
      strategy_proof: ""
    });
  }
}
