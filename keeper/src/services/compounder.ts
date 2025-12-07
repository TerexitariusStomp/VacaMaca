import { Session } from "@wharfkit/session";
import { sendAction } from "../executor/transaction-executor";
import { ResourceManager } from "../executor/resource-manager";

export class Compounder {
  constructor(private rm: ResourceManager) {}
  async execute(session: Session, vault: string) {
    await this.rm.ensureResources(session);
    await sendAction(session, vault, "compound", { keeper: session.actor });
  }
}
