import { APIClient } from "@wharfkit/antelope";

export interface Position {
  id: number;
  tickLower: number;
  tickUpper: number;
  liquidity: string;
}

export class PositionMonitor {
  private client: APIClient;
  constructor(rpcEndpoint: string, private vaults: string[]) {
    this.client = new APIClient({ url: rpcEndpoint });
  }

  async getPositions(vault: string): Promise<Position[]> {
    const res = await this.client.v1.chain.get_table_rows({
      code: vault,
      scope: vault,
      table: "positions",
      limit: 100
    });
    return res.rows as Position[];
  }
}
