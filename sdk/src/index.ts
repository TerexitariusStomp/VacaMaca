import { Session } from "@wharfkit/session";
import { APIClient } from "@wharfkit/antelope";

interface ChainConfig {
  chainId: string;
  rpcEndpoint: string;
  registryContract: string;
}

const CHAIN_CONFIGS: Record<string, ChainConfig> = {
  eos: {
    chainId: "aca376f206b8fc25a6ed44dbdc66547c36c6c33e3a119ffbeaef943642f0e906",
    rpcEndpoint: "https://eos.greymass.com",
    registryContract: "clm.registry"
  },
  wax: {
    chainId: "1064487b3cd1a897ce03ae5b6a865651747e2e152090f99c1d19d44e01aea5a4",
    rpcEndpoint: "https://wax.greymass.com",
    registryContract: "clm.registry"
  },
  telos: {
    chainId: "4667b205c6838ef70ff7988f6e8257e8be0e1284a2f59699054a018f743b1d11",
    rpcEndpoint: "https://telos.greymass.com",
    registryContract: "clm.registry"
  }
};

export interface VaultInfo {
  contract: string;
  poolId: number;
  tokenA: { contract: string; symbol: string };
  tokenB: { contract: string; symbol: string };
  feeTier: number;
  strategyType: string;
  paused: boolean;
  totals: { totalA: string; totalB: string; totalShares: string; feePoolA: string; feePoolB: string };
}

export interface DepositParams {
  vault: string;
  amountA: string;
  amountB: string;
}

export interface WithdrawParams {
  vault: string;
  shares: string;
  minA?: string;
  minB?: string;
}

export class CLMClient {
  private client: APIClient;
  private session: Session | null = null;
  private config: ChainConfig;

  constructor(options: { chain: keyof typeof CHAIN_CONFIGS; rpcEndpoint?: string; registryContract?: string }) {
    const base = CHAIN_CONFIGS[options.chain];
    this.config = {
      ...base,
      rpcEndpoint: options.rpcEndpoint || base.rpcEndpoint,
      registryContract: options.registryContract || base.registryContract
    };
    this.client = new APIClient({ url: this.config.rpcEndpoint });
  }

  setSession(session: Session): void {
    this.session = session;
  }

  async getVaults(): Promise<VaultInfo[]> {
    const registry = await this.client.v1.chain.get_table_rows({
      code: this.config.registryContract,
      scope: this.config.registryContract,
      table: "vaults",
      limit: 100
    });
    const results: VaultInfo[] = [];
    for (const row of registry.rows) {
      const info = await this.getVaultInfo(row.contract);
      results.push(info);
    }
    return results;
  }

  async getVaultInfo(vaultContract: string): Promise<VaultInfo> {
    const [config, state] = await Promise.all([
      this.client.v1.chain.get_table_rows({
        code: vaultContract,
        scope: vaultContract,
        table: "vaultconfig",
        limit: 1
      }),
      this.client.v1.chain.get_table_rows({
        code: vaultContract,
        scope: vaultContract,
        table: "vaultstate",
        limit: 1
      })
    ]);
    const cfg = config.rows[0];
    const st = state.rows[0] || { total_a: "0", total_b: "0", total_shares: "0", fee_pool_a: "0", fee_pool_b: "0" };
    return {
      contract: vaultContract,
      poolId: cfg.pool_id,
      tokenA: { contract: cfg.token_a_contract, symbol: cfg.token_a_symbol },
      tokenB: { contract: cfg.token_b_contract, symbol: cfg.token_b_symbol },
      feeTier: cfg.fee_tier,
      strategyType: JSON.parse(cfg.strategy_config || "{}").type || "",
      paused: cfg.paused,
      totals: {
        totalA: st.total_a,
        totalB: st.total_b,
        totalShares: st.total_shares,
        feePoolA: st.fee_pool_a,
        feePoolB: st.fee_pool_b
      }
    };
  }

  async deposit(params: DepositParams): Promise<string> {
    if (!this.session) throw new Error("Session not set");
    const info = await this.getVaultInfo(params.vault);
    const actions = [
      {
        account: info.tokenA.contract,
        name: "transfer",
        authorization: [this.session.permissionLevel],
        data: {
          from: this.session.actor,
          to: params.vault,
          quantity: params.amountA,
          memo: "deposit"
        }
      },
      {
        account: info.tokenB.contract,
        name: "transfer",
        authorization: [this.session.permissionLevel],
        data: {
          from: this.session.actor,
          to: params.vault,
          quantity: params.amountB,
          memo: "deposit"
        }
      }
    ];
    const result = await this.session.transact({ actions });
    return result.response?.transaction_id || "";
  }

  async withdraw(params: WithdrawParams): Promise<string> {
    if (!this.session) throw new Error("Session not set");
    const action = {
      account: params.vault,
      name: "withdraw",
      authorization: [this.session.permissionLevel],
      data: {
        owner: this.session.actor,
        shares: params.shares,
        min_a: params.minA || "0",
        min_b: params.minB || "0"
      }
    };
    const result = await this.session.transact({ action });
    return result.response?.transaction_id || "";
  }

  async claimFees(vault: string): Promise<string> {
    if (!this.session) throw new Error("Session not set");
    const action = {
      account: vault,
      name: "claimfees",
      authorization: [this.session.permissionLevel],
      data: { owner: this.session.actor }
    };
    const result = await this.session.transact({ action });
    return result.response?.transaction_id || "";
  }

  async calculateShareValue(vault: string, shares: string): Promise<{ amountA: string; amountB: string }> {
    const info = await this.getVaultInfo(vault);
    const totalShares = BigInt(info.totals.totalShares || "0");
    if (totalShares === 0n) return { amountA: "0", amountB: "0" };
    const userShares = BigInt(shares);
    const amtA = (BigInt(info.totals.totalA || "0") * userShares) / totalShares;
    const amtB = (BigInt(info.totals.totalB || "0") * userShares) / totalShares;
    return { amountA: amtA.toString(), amountB: amtB.toString() };
  }

  async calculateTVLUSD(_vault: string): Promise<number> {
    // Placeholder: integrate price oracles later
    return 0;
  }

  async calculateAPR(_vault: string): Promise<{ fees: number; total: number }> {
    // Placeholder until analytics implemented
    return { fees: 0, total: 0 };
  }
}

export default CLMClient;
