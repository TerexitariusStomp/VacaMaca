import { Session } from "@wharfkit/session";
import { APIClient } from "@wharfkit/antelope";

export class ResourceManager {
  async ensureResources(session: Session): Promise<void> {
    const client = new APIClient({ url: session.chain.url });
    const account = await client.v1.chain.get_account(session.actor.toString());

    const cpuUsedPercent = account.cpu_limit.used / Math.max(account.cpu_limit.max, 1);
    const netUsedPercent = account.net_limit.used / Math.max(account.net_limit.max, 1);

    if (cpuUsedPercent > 0.8) {
      await this.powerUp(session, "cpu");
    }
    if (netUsedPercent > 0.8) {
      await this.powerUp(session, "net");
    }
  }

  private async powerUp(session: Session, resource: "cpu" | "net"): Promise<void> {
    const action = {
      account: "eosio",
      name: "powerup",
      authorization: [session.permissionLevel],
      data: {
        payer: session.actor,
        receiver: session.actor,
        days: 1,
        net_frac: resource === "net" ? "10000000000000" : "0",
        cpu_frac: resource === "cpu" ? "10000000000000" : "0",
        max_payment: "0.1000 EOS"
      }
    };
    await session.transact({ action });
  }
}
