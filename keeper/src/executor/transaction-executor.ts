import { Session } from "@wharfkit/session";

export async function sendAction(session: Session, account: string, name: string, data: any) {
  return await session.transact({
    action: {
      account,
      name,
      authorization: [session.permissionLevel],
      data
    }
  });
}
