import { Session } from "@wharfkit/session";
import { sendAction } from "../executor/transaction-executor";
import { ResourceManager } from "../executor/resource-manager";

export class Emergency {
  constructor(private rm: ResourceManager) {}
  async pause(session: Session, vault: string) {
    await this.rm.ensureResources(session);
    await sendAction(session, vault, "pause", { admin: session.actor });
  }
}
