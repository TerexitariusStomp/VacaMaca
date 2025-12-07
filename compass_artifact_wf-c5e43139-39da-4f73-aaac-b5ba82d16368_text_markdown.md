# Automated Concentrated Liquidity Manager for Alcor Exchange

**Building a Steer Protocol-style CLM system adapted for Antelope chains requires a hybrid architecture combining on-chain vaults with off-chain strategy execution.** This document provides a complete PRD, architecture design, and initial codebase structure for deploying automated liquidity management across EOS, WAX, Telos, and Proton. The key innovation lies in adapting Steer's WASM-based strategy pattern to Antelope's account-based resource model, where positions are table rows rather than NFTs and resources operate on staking/PowerUp rather than gas fees.

---

## Product overview and objectives

The Alcor CLM system automates concentrated liquidity position management on Alcor's swap.alcor pools across all supported Antelope chains. Users deposit token pairs into strategy vaults, receive fungible LP tokens representing their share, and the system automatically maintains optimal tick ranges based on configurable strategies.

**Primary objectives** include maximizing fee generation through optimal range positioning, minimizing impermanent loss through intelligent rebalancing, providing one-click concentrated liquidity exposure for passive LPs, and delivering a consistent experience across EOS, WAX, Telos, and Proton chains. Target users span DeFi protocols seeking treasury management, individual LPs wanting hands-off CLM exposure, and DAOs requiring automated liquidity provisioning.

**Core value proposition**: While Alcor provides concentrated liquidity infrastructure, managing positions manually requires constant monitoring and rebalancing. This system abstracts that complexity—users deposit and the vault handles positioning, rebalancing, and fee compounding automatically.

---

## Technical architecture

### System component overview

The architecture follows Steer Protocol's proven pattern of separating execution (on-chain) from strategy computation (off-chain), adapted for Antelope's unique characteristics:

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         ALCOR CLM SYSTEM ARCHITECTURE                     │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│   USER LAYER                                                              │
│   ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────────────┐  │
│   │  Web dApp   │  │ Mobile App  │  │  SDK (@alcorclm/sdk)            │  │
│   │  (React)    │  │  (Anchor)   │  │  deposit/withdraw/stats         │  │
│   └──────┬──────┘  └──────┬──────┘  └──────────────┬──────────────────┘  │
│          │                │                         │                     │
│          └────────────────┼─────────────────────────┘                     │
│                           ▼                                               │
│   ┌───────────────────────────────────────────────────────────────────┐  │
│   │                    WALLET INTEGRATION (WharfKit)                   │  │
│   │   Anchor | Wombat | WAX Cloud Wallet | Proton Wallet              │  │
│   └───────────────────────────────────────────────────────────────────┘  │
│                           │                                               │
├───────────────────────────┼───────────────────────────────────────────────┤
│   ON-CHAIN LAYER          ▼                                               │
│   ┌───────────────────────────────────────────────────────────────────┐  │
│   │                     VAULT CONTRACT (clm.vault)                     │  │
│   │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────────┐  │  │
│   │  │ Deposit/Withdraw│ │  Share Token    │ │  Position Manager   │  │  │
│   │  │ (multi-asset)   │ │  (fungible)     │ │  (Alcor integration)│  │  │
│   │  └─────────────────┘ └─────────────────┘ └─────────────────────┘  │  │
│   │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────────┐  │  │
│   │  │ Fee Collection  │ │ Access Control  │ │  Emergency Actions  │  │  │
│   │  │ & Distribution  │ │ (keepers/admin) │ │  (pause/withdraw)   │  │  │
│   │  └─────────────────┘ └─────────────────┘ └─────────────────────┘  │  │
│   └───────────────────────────────────────────────────────────────────┘  │
│                           │                                               │
│   ┌───────────────────────┼───────────────────────────────────────────┐  │
│   │  ALCOR POOLS          ▼                                            │  │
│   │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                  │  │
│   │  │ swap.alcor  │ │  positions  │ │ observations│                  │  │
│   │  │ (pools)     │ │  (LP data)  │ │ (TWAP)      │                  │  │
│   │  └─────────────┘ └─────────────┘ └─────────────┘                  │  │
│   └───────────────────────────────────────────────────────────────────┘  │
│                                                                           │
├───────────────────────────────────────────────────────────────────────────┤
│   OFF-CHAIN LAYER                                                         │
│   ┌───────────────────────────────────────────────────────────────────┐  │
│   │                    KEEPER SERVICE (Node.js/TypeScript)             │  │
│   │  ┌──────────────┐ ┌──────────────┐ ┌────────────────────────────┐ │  │
│   │  │ Price Monitor│ │ Strategy     │ │ Transaction Executor       │ │  │
│   │  │ (WebSocket)  │ │ Engine (WASM)│ │ (eosjs/WharfKit)           │ │  │
│   │  └──────────────┘ └──────────────┘ └────────────────────────────┘ │  │
│   │  ┌──────────────┐ ┌──────────────┐ ┌────────────────────────────┐ │  │
│   │  │ Multi-Keeper │ │ Gas Manager  │ │ Health Monitor             │ │  │
│   │  │ Consensus    │ │ (PowerUp)    │ │ (Prometheus)               │ │  │
│   │  └──────────────┘ └──────────────┘ └────────────────────────────┘ │  │
│   └───────────────────────────────────────────────────────────────────┘  │
│                                                                           │
│   ┌───────────────────────────────────────────────────────────────────┐  │
│   │                    ANALYTICS & STORAGE                             │  │
│   │  ┌──────────────┐ ┌──────────────┐ ┌────────────────────────────┐ │  │
│   │  │ PostgreSQL   │ │ Redis Cache  │ │ Hyperion History           │ │  │
│   │  │ (metrics)    │ │ (state)      │ │ (chain indexing)           │ │  │
│   │  └──────────────┘ └──────────────┘ └────────────────────────────┘ │  │
│   └───────────────────────────────────────────────────────────────────┘  │
│                                                                           │
└──────────────────────────────────────────────────────────────────────────┘
```

### Smart contract architecture for Antelope

Unlike EVM chains, Antelope uses C++ contracts with table-based storage. The vault system adapts Steer's pattern to this model:

**Vault Contract** (`clm.vault`) manages deposits, withdrawals, and share accounting. It holds positions in Alcor pools and delegates rebalancing authority to registered keepers.

**Registry Contract** (`clm.registry`) tracks all deployed vaults, their strategies, and approved keepers—similar to Steer's VaultRegistry but adapted for Antelope's singleton account model.

**Strategy Configuration** is stored on-chain as serialized JSON in the vault tables, while actual strategy computation happens off-chain in WASM modules executed by keepers.

---

## Smart contract specification

### Core data structures

```cpp
// clm.vault contract - Primary vault data structures

// Vault configuration stored in singleton
struct [[eosio::table]] vaultconfig {
    uint64_t        pool_id;              // Alcor pool ID
    name            token_a_contract;      // Token A contract
    symbol          token_a_symbol;        // Token A symbol
    name            token_b_contract;      // Token B contract  
    symbol          token_b_symbol;        // Token B symbol
    uint32_t        fee_tier;             // Pool fee tier (500/3000/10000)
    
    // Strategy parameters (JSON-encoded for flexibility)
    std::string     strategy_config;       // {"type":"dynamic","width":0.1,...}
    
    // Fee structure
    uint16_t        management_fee_bps;    // Management fee (basis points)
    uint16_t        performance_fee_bps;   // Performance fee (basis points)
    
    // Operational
    name            admin;                 // Admin account
    bool            paused;                // Emergency pause flag
    uint32_t        last_rebalance;        // Unix timestamp
    uint32_t        min_rebalance_interval; // Minimum seconds between rebalances
    
    uint64_t primary_key() const { return pool_id; }
};

// User shares tracking
struct [[eosio::table]] shares {
    name            owner;
    asset           amount;                // Share token balance
    uint64_t        deposit_time;          // For time-weighted calculations
    
    uint64_t primary_key() const { return owner.value; }
};

// Vault LP positions in Alcor
struct [[eosio::table]] positions {
    uint64_t        id;
    uint64_t        alcor_position_id;     // Reference to swap.alcor position
    int32_t         tick_lower;
    int32_t         tick_upper;
    uint128_t       liquidity;
    asset           fees_a_uncollected;
    asset           fees_b_uncollected;
    std::string     position_type;         // "base" or "limit"
    
    uint64_t primary_key() const { return id; }
};

// Keeper registry
struct [[eosio::table]] keepers {
    name            keeper;
    bool            active;
    uint64_t        successful_rebalances;
    uint64_t        failed_rebalances;
    uint32_t        last_action;
    
    uint64_t primary_key() const { return keeper.value; }
};

// Historical snapshots for performance tracking
struct [[eosio::table]] snapshots {
    uint64_t        id;
    uint32_t        timestamp;
    asset           total_a;
    asset           total_b;
    asset           total_shares;
    int32_t         current_tick;
    uint128_t       sqrt_price_x64;
    
    uint64_t primary_key() const { return id; }
};
```

### Core contract actions

```cpp
// clm.vault contract actions

class [[eosio::contract("clm.vault")]] clmvault : public contract {
public:
    using contract::contract;
    
    // ============ USER ACTIONS ============
    
    // Deposit tokens (called via transfer notification)
    [[eosio::on_notify("*::transfer")]]
    void on_transfer(name from, name to, asset quantity, std::string memo);
    
    // Withdraw shares for underlying tokens
    [[eosio::action]]
    void withdraw(name owner, asset shares, asset min_a, asset min_b);
    
    // Claim accumulated fees (for vault LP share holders)
    [[eosio::action]]
    void claimfees(name owner);
    
    // ============ KEEPER ACTIONS ============
    
    // Execute rebalance with new tick range
    [[eosio::action]]
    void rebalance(
        name keeper,
        int32_t new_tick_lower,
        int32_t new_tick_upper,
        std::vector<uint64_t> positions_to_close,
        std::string strategy_proof  // Optional: hash of strategy computation
    );
    
    // Collect fees from Alcor and compound
    [[eosio::action]]
    void compound(name keeper);
    
    // ============ ADMIN ACTIONS ============
    
    // Initialize vault
    [[eosio::action]]
    void init(
        uint64_t pool_id,
        name token_a_contract,
        symbol token_a_symbol,
        name token_b_contract,
        symbol token_b_symbol,
        std::string strategy_config,
        uint16_t management_fee_bps,
        uint16_t performance_fee_bps,
        name admin
    );
    
    // Update strategy configuration
    [[eosio::action]]
    void setstrategy(name admin, std::string new_config);
    
    // Add/remove keepers
    [[eosio::action]]
    void setkeeper(name admin, name keeper, bool active);
    
    // Emergency pause
    [[eosio::action]]
    void pause(name admin);
    
    [[eosio::action]]
    void unpause(name admin);
    
    // Emergency withdraw all (returns pro-rata to share holders)
    [[eosio::action]]
    void emergencyexit(name admin);
    
private:
    // Internal helpers
    void mint_shares(name to, asset amount);
    void burn_shares(name from, asset amount);
    asset calculate_shares_for_deposit(asset amount_a, asset amount_b);
    std::pair<asset, asset> calculate_tokens_for_shares(asset shares);
    void open_alcor_position(int32_t tick_lower, int32_t tick_upper, asset amount_a, asset amount_b);
    void close_alcor_position(uint64_t position_id);
    void collect_alcor_fees(uint64_t position_id);
};
```

### Alcor integration patterns

The vault interacts with Alcor's `swap.alcor` contract through transfer memos and direct table reads:

```cpp
// Opening a position in Alcor (send tokens with memo)
void clmvault::open_alcor_position(int32_t tick_lower, int32_t tick_upper, 
                                    asset amount_a, asset amount_b) {
    // Memo format: "openpos#<pool_id>#<tick_lower>#<tick_upper>"
    std::string memo = "openpos#" + std::to_string(config.pool_id) + "#" + 
                       std::to_string(tick_lower) + "#" + std::to_string(tick_upper);
    
    // Transfer token A
    action(
        permission_level{get_self(), "active"_n},
        config.token_a_contract,
        "transfer"_n,
        std::make_tuple(get_self(), "swap.alcor"_n, amount_a, memo)
    ).send();
    
    // Transfer token B  
    action(
        permission_level{get_self(), "active"_n},
        config.token_b_contract,
        "transfer"_n,
        std::make_tuple(get_self(), "swap.alcor"_n, amount_b, memo)
    ).send();
}

// Reading current pool state from Alcor
struct alcor_pool {
    uint64_t id;
    bool active;
    extended_asset tokenA;
    extended_asset tokenB;
    uint32_t fee;
    struct {
        uint128_t sqrtPriceX64;
        int32_t tick;
    } currSlot;
    uint128_t liquidity;
};

alcor_pool get_pool_state(uint64_t pool_id) {
    alcor_pools_table pools("swap.alcor"_n, "swap.alcor"_n.value);
    return pools.get(pool_id, "Pool not found");
}

// Reading vault's positions from Alcor
std::vector<alcor_position> get_vault_positions(name vault, uint64_t pool_id) {
    alcor_positions_table positions("swap.alcor"_n, pool_id);
    std::vector<alcor_position> result;
    
    for (auto& pos : positions) {
        if (pos.owner == vault) {
            result.push_back(pos);
        }
    }
    return result;
}
```

---

## Strategy engine specification

### WASM strategy module interface

Following Steer's AssemblyScript pattern, strategies are compiled to WASM and executed off-chain by keepers:

```typescript
// Strategy interface (AssemblyScript)
// File: assembly/index.ts

import { JSON } from "assemblyscript-json";

// Configuration schema for vault creation UI
export function config(): string {
  return `{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Dynamic Range Strategy",
    "type": "object",
    "properties": {
      "rangeWidthPercent": {
        "type": "number",
        "description": "Base range width as percentage of price",
        "default": 10,
        "minimum": 1,
        "maximum": 100
      },
      "rebalanceThresholdPercent": {
        "type": "number",
        "description": "Price deviation to trigger rebalance",
        "default": 5,
        "minimum": 1,
        "maximum": 50
      },
      "volatilityWindow": {
        "type": "integer",
        "description": "Number of candles for volatility calculation",
        "default": 24,
        "minimum": 6,
        "maximum": 168
      },
      "volatilityMultiplier": {
        "type": "number",
        "description": "Multiplier for volatility-adjusted range",
        "default": 2.0,
        "minimum": 0.5,
        "maximum": 5.0
      }
    },
    "required": ["rangeWidthPercent", "rebalanceThresholdPercent"]
  }`;
}

// Memory storage for parsed config
let rangeWidth: f64 = 0.1;
let rebalanceThreshold: f64 = 0.05;
let volWindow: i32 = 24;
let volMultiplier: f64 = 2.0;

export function initialize(configJson: string): void {
  const parsed = <JSON.Obj>JSON.parse(configJson);
  
  rangeWidth = parsed.getFloat("rangeWidthPercent")!._num / 100;
  rebalanceThreshold = parsed.getFloat("rebalanceThresholdPercent")!._num / 100;
  volWindow = i32(parsed.getInteger("volatilityWindow")!._num);
  volMultiplier = parsed.getFloat("volatilityMultiplier")!._num;
}

// Execution context provided by keeper
interface ExecutionContext {
  currentTick: i32;
  sqrtPriceX64: string;
  positions: Position[];
  totalAmount0: string;
  totalAmount1: string;
  poolFee: i32;
  tickSpacing: i32;
  lastRebalanceTime: i32;
  blockTime: i32;
}

interface Position {
  tickLower: i32;
  tickUpper: i32;
  liquidity: string;
}

interface PriceCandle {
  timestamp: i32;
  open: f64;
  high: f64;
  low: f64;
  close: f64;
  volume: f64;
}

// Main execution function
export function execute(contextJson: string, priceDataJson: string): string {
  const context = parseContext(contextJson);
  const candles = parseCandles(priceDataJson);
  
  // Calculate current price from sqrtPriceX64
  const currentPrice = sqrtPriceToPrice(context.sqrtPriceX64);
  
  // Check if rebalance is needed
  const positionCenter = getPositionCenter(context.positions[0]);
  const deviation = Math.abs(currentPrice - positionCenter) / positionCenter;
  
  if (deviation < rebalanceThreshold) {
    return JSON.stringify({ action: "none", reason: "Within threshold" });
  }
  
  // Calculate volatility-adjusted range
  const volatility = calculateVolatility(candles, volWindow);
  const adjustedWidth = rangeWidth * (1 + volatility * volMultiplier);
  
  // Calculate new tick range
  const newTickLower = priceToTick(currentPrice * (1 - adjustedWidth / 2));
  const newTickUpper = priceToTick(currentPrice * (1 + adjustedWidth / 2));
  
  // Round to tick spacing
  const roundedLower = roundToTickSpacing(newTickLower, context.tickSpacing);
  const roundedUpper = roundToTickSpacing(newTickUpper, context.tickSpacing);
  
  return JSON.stringify({
    action: "rebalance",
    tickLower: roundedLower,
    tickUpper: roundedUpper,
    positionsToClose: context.positions.map(p => p.id),
    metadata: {
      currentPrice,
      volatility,
      adjustedWidth,
      deviation
    }
  });
}

// Utility functions
function priceToTick(price: f64): i32 {
  return i32(Math.floor(Math.log(price) / Math.log(1.0001)));
}

function tickToPrice(tick: i32): f64 {
  return Math.pow(1.0001, f64(tick));
}

function roundToTickSpacing(tick: i32, spacing: i32): i32 {
  return i32(Math.floor(f64(tick) / f64(spacing))) * spacing;
}

function calculateVolatility(candles: PriceCandle[], window: i32): f64 {
  if (candles.length < window) return 0;
  
  const returns: f64[] = [];
  for (let i = 1; i < window && i < candles.length; i++) {
    returns.push(Math.log(candles[i].close / candles[i-1].close));
  }
  
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
  
  return Math.sqrt(variance);
}
```

### Available strategy types

The system supports multiple pre-built strategy modules:

| Strategy | Description | Best For |
|----------|-------------|----------|
| **Static Range** | Fixed tick range, no automatic adjustment | Stable pairs, passive LPs |
| **Dynamic Range** | Adjusts width based on volatility | General purpose, moderate activity |
| **Bollinger Bands** | Range follows 2σ bands around 20-period MA | Trending markets |
| **Mean Reversion** | Narrow range assuming price returns to mean | Range-bound pairs |
| **Trailing Stop** | Range follows price with trailing offset | Directional markets |
| **GARCH** | AR(1)-GARCH(1,1) volatility forecasting | Sophisticated risk management |

---

## Keeper service architecture

### Service structure

```typescript
// keeper-service/src/index.ts

import { Session } from '@wharfkit/session';
import { WalletPluginPrivateKey } from '@wharfkit/wallet-plugin-privatekey';
import { APIClient } from '@wharfkit/antelope';
import { loadStrategy, executeStrategy } from './strategy-executor';
import { PriceMonitor } from './monitors/price-monitor';
import { PositionMonitor } from './monitors/position-monitor';
import { ResourceManager } from './resource-manager';
import { MetricsCollector } from './metrics';
import { AlertManager } from './alerts';

interface ChainConfig {
  chainId: string;
  rpcEndpoint: string;
  vaultContracts: string[];
  alcorApiBase: string;
}

const CHAINS: Record<string, ChainConfig> = {
  eos: {
    chainId: 'aca376f206b8fc25a6ed44dbdc66547c36c6c33e3a119ffbeaef943642f0e906',
    rpcEndpoint: 'https://eos.greymass.com',
    vaultContracts: ['clmvault1111', 'clmvault2222'],
    alcorApiBase: 'https://eos.alcor.exchange/api/v2'
  },
  wax: {
    chainId: '1064487b3cd1a897ce03ae5b6a865651747e2e152090f99c1d19d44e01aea5a4',
    rpcEndpoint: 'https://wax.greymass.com',
    vaultContracts: ['clmvault.wax'],
    alcorApiBase: 'https://wax.alcor.exchange/api/v2'
  },
  telos: {
    chainId: '4667b205c6838ef70ff7988f6e8257e8be0e1284a2f59699054a018f743b1d11',
    rpcEndpoint: 'https://telos.greymass.com',
    vaultContracts: ['clmvaulttlos'],
    alcorApiBase: 'https://telos.alcor.exchange/api/v2'
  }
};

class KeeperService {
  private sessions: Map<string, Session> = new Map();
  private priceMonitors: Map<string, PriceMonitor> = new Map();
  private positionMonitors: Map<string, PositionMonitor> = new Map();
  private resourceManager: ResourceManager;
  private metrics: MetricsCollector;
  private alerts: AlertManager;
  
  constructor(private keeperKey: string) {
    this.resourceManager = new ResourceManager();
    this.metrics = new MetricsCollector();
    this.alerts = new AlertManager();
  }
  
  async initialize(): Promise<void> {
    // Initialize sessions for each chain
    for (const [chainName, config] of Object.entries(CHAINS)) {
      const session = new Session({
        chain: {
          id: config.chainId,
          url: config.rpcEndpoint
        },
        actor: 'keeperacct11',
        permission: 'active',
        walletPlugin: new WalletPluginPrivateKey(this.keeperKey)
      });
      
      this.sessions.set(chainName, session);
      
      // Initialize monitors
      this.priceMonitors.set(chainName, new PriceMonitor(config.alcorApiBase));
      this.positionMonitors.set(chainName, new PositionMonitor(
        config.rpcEndpoint,
        config.vaultContracts
      ));
    }
  }
  
  async runLoop(): Promise<void> {
    console.log('Starting keeper service...');
    
    while (true) {
      for (const [chainName, session] of this.sessions) {
        try {
          await this.processChain(chainName, session);
        } catch (error) {
          console.error(`Error processing ${chainName}:`, error);
          this.alerts.sendAlert('error', `Chain processing failed: ${chainName}`, error);
        }
      }
      
      // Wait before next iteration
      await sleep(10000); // 10 seconds
    }
  }
  
  private async processChain(chainName: string, session: Session): Promise<void> {
    const config = CHAINS[chainName];
    const priceMonitor = this.priceMonitors.get(chainName)!;
    const positionMonitor = this.positionMonitors.get(chainName)!;
    
    for (const vaultContract of config.vaultContracts) {
      const vaultState = await this.getVaultState(session, vaultContract);
      
      if (vaultState.paused) {
        continue;
      }
      
      // Get current prices and position data
      const poolData = await priceMonitor.getPoolData(vaultState.poolId);
      const positions = await positionMonitor.getPositions(vaultContract);
      const priceHistory = await priceMonitor.getPriceHistory(vaultState.poolId, 168);
      
      // Build execution context
      const context = {
        currentTick: poolData.currSlot.tick,
        sqrtPriceX64: poolData.currSlot.sqrtPriceX64,
        positions: positions.map(p => ({
          id: p.id,
          tickLower: p.tickLower,
          tickUpper: p.tickUpper,
          liquidity: p.liquidity
        })),
        totalAmount0: vaultState.totalA,
        totalAmount1: vaultState.totalB,
        poolFee: poolData.fee,
        tickSpacing: poolData.tickSpacing,
        lastRebalanceTime: vaultState.lastRebalance,
        blockTime: Math.floor(Date.now() / 1000)
      };
      
      // Execute strategy
      const strategyModule = await loadStrategy(vaultState.strategyType);
      strategyModule.initialize(vaultState.strategyConfig);
      const result = JSON.parse(strategyModule.execute(
        JSON.stringify(context),
        JSON.stringify(priceHistory)
      ));
      
      // Process result
      if (result.action === 'rebalance') {
        await this.executeRebalance(
          session,
          vaultContract,
          result.tickLower,
          result.tickUpper,
          result.positionsToClose
        );
        
        this.metrics.recordRebalance(chainName, vaultContract);
      } else if (result.action === 'compound') {
        await this.executeCompound(session, vaultContract);
        this.metrics.recordCompound(chainName, vaultContract);
      }
    }
  }
  
  private async executeRebalance(
    session: Session,
    vaultContract: string,
    tickLower: number,
    tickUpper: number,
    positionsToClose: number[]
  ): Promise<void> {
    // Ensure we have enough resources
    await this.resourceManager.ensureResources(session);
    
    const action = {
      account: vaultContract,
      name: 'rebalance',
      authorization: [session.permissionLevel],
      data: {
        keeper: session.actor,
        new_tick_lower: tickLower,
        new_tick_upper: tickUpper,
        positions_to_close: positionsToClose,
        strategy_proof: '' // Optional cryptographic proof
      }
    };
    
    const result = await session.transact({ action });
    console.log(`Rebalance executed: ${result.response?.transaction_id}`);
  }
  
  private async executeCompound(session: Session, vaultContract: string): Promise<void> {
    await this.resourceManager.ensureResources(session);
    
    const action = {
      account: vaultContract,
      name: 'compound',
      authorization: [session.permissionLevel],
      data: {
        keeper: session.actor
      }
    };
    
    const result = await session.transact({ action });
    console.log(`Compound executed: ${result.response?.transaction_id}`);
  }
  
  private async getVaultState(session: Session, vaultContract: string): Promise<VaultState> {
    const client = new APIClient({ url: session.chain.url });
    
    const configResult = await client.v1.chain.get_table_rows({
      code: vaultContract,
      scope: vaultContract,
      table: 'vaultconfig',
      limit: 1
    });
    
    return configResult.rows[0];
  }
}

// Resource management for Antelope
class ResourceManager {
  async ensureResources(session: Session): Promise<void> {
    const account = await session.client.v1.chain.get_account(session.actor);
    
    // Check CPU
    const cpuUsedPercent = account.cpu_limit.used / account.cpu_limit.max;
    if (cpuUsedPercent > 0.8) {
      // PowerUp for more CPU (EOS)
      await this.powerUp(session, 'cpu');
    }
    
    // Check NET
    const netUsedPercent = account.net_limit.used / account.net_limit.max;
    if (netUsedPercent > 0.8) {
      await this.powerUp(session, 'net');
    }
  }
  
  private async powerUp(session: Session, resource: 'cpu' | 'net'): Promise<void> {
    const action = {
      account: 'eosio',
      name: 'powerup',
      authorization: [session.permissionLevel],
      data: {
        payer: session.actor,
        receiver: session.actor,
        days: 1,
        net_frac: resource === 'net' ? '10000000000000' : '0',
        cpu_frac: resource === 'cpu' ? '10000000000000' : '0',
        max_payment: '0.1000 EOS' // Adjust per chain
      }
    };
    
    await session.transact({ action });
  }
}

// Start service
const keeper = new KeeperService(process.env.KEEPER_PRIVATE_KEY!);
keeper.initialize().then(() => keeper.runLoop());
```

### Price monitoring module

```typescript
// keeper-service/src/monitors/price-monitor.ts

import { io, Socket } from 'socket.io-client';
import fetch from 'node-fetch';

interface PoolData {
  id: number;
  tokenA: { contract: string; symbol: string; quantity: string };
  tokenB: { contract: string; symbol: string; quantity: string };
  fee: number;
  tickSpacing: number;
  currSlot: {
    sqrtPriceX64: string;
    tick: number;
  };
  liquidity: string;
}

interface PriceCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export class PriceMonitor {
  private socket: Socket | null = null;
  private poolCache: Map<number, PoolData> = new Map();
  
  constructor(private apiBase: string) {}
  
  async getPoolData(poolId: number): Promise<PoolData> {
    const response = await fetch(`${this.apiBase}/swap/pools/${poolId}`);
    const data = await response.json() as PoolData;
    this.poolCache.set(poolId, data);
    return data;
  }
  
  async getPriceHistory(poolId: number, hours: number): Promise<PriceCandle[]> {
    const resolution = 3600; // 1 hour candles
    const to = Math.floor(Date.now() / 1000);
    const from = to - (hours * 3600);
    
    const response = await fetch(
      `${this.apiBase}/swap/pools/${poolId}/charts?` +
      `resolution=${resolution}&from=${from}&to=${to}`
    );
    
    return await response.json() as PriceCandle[];
  }
  
  subscribeToPool(poolId: number, callback: (data: any) => void): void {
    if (!this.socket) {
      this.socket = io(this.apiBase.replace('/api/v2', ''));
    }
    
    this.socket.emit('subscribe', {
      room: 'ticker',
      params: { market: poolId }
    });
    
    this.socket.on('tick', callback);
  }
  
  unsubscribe(): void {
    this.socket?.disconnect();
    this.socket = null;
  }
}
```

---

## SDK specification

### Installation and initialization

```typescript
// @alcorclm/sdk package

// Installation: npm install @alcorclm/sdk @wharfkit/session

import { CLMClient, VaultInfo, UserPosition } from '@alcorclm/sdk';
import { Session } from '@wharfkit/session';

// Initialize client
const clm = new CLMClient({
  chain: 'wax', // or 'eos', 'telos', 'proton'
  rpcEndpoint: 'https://wax.greymass.com', // Optional custom endpoint
  registryContract: 'clm.registry' // Optional custom registry
});

// Connect wallet session for transactions
clm.setSession(walletSession);
```

### Core SDK interface

```typescript
// @alcorclm/sdk/src/index.ts

import { Session } from '@wharfkit/session';
import { APIClient, Asset, Name } from '@wharfkit/antelope';

interface ChainConfig {
  chainId: string;
  rpcEndpoint: string;
  registryContract: string;
  alcorContract: string;
}

const CHAIN_CONFIGS: Record<string, ChainConfig> = {
  eos: {
    chainId: 'aca376f206b8fc25a6ed44dbdc66547c36c6c33e3a119ffbeaef943642f0e906',
    rpcEndpoint: 'https://eos.greymass.com',
    registryContract: 'clm.registry',
    alcorContract: 'swap.alcor'
  },
  wax: {
    chainId: '1064487b3cd1a897ce03ae5b6a865651747e2e152090f99c1d19d44e01aea5a4',
    rpcEndpoint: 'https://wax.greymass.com',
    registryContract: 'clm.registry',
    alcorContract: 'swap.alcor'
  },
  telos: {
    chainId: '4667b205c6838ef70ff7988f6e8257e8be0e1284a2f59699054a018f743b1d11',
    rpcEndpoint: 'https://telos.greymass.com',
    registryContract: 'clm.registry',
    alcorContract: 'swap.alcor'
  }
};

export interface VaultInfo {
  contract: string;
  poolId: number;
  tokenA: { contract: string; symbol: string };
  tokenB: { contract: string; symbol: string };
  feeTier: number;
  strategyType: string;
  totalValueLocked: { amountA: string; amountB: string; usdValue: number };
  apr: { fees: number; total: number };
  positions: { tickLower: number; tickUpper: number; liquidity: string }[];
  shareToken: { contract: string; symbol: string; totalSupply: string };
  fees: { management: number; performance: number };
  paused: boolean;
}

export interface UserPosition {
  vault: string;
  shares: string;
  shareValue: { amountA: string; amountB: string; usdValue: number };
  depositedValue: { amountA: string; amountB: string; usdValue: number };
  pnl: { absolute: number; percentage: number };
  pendingFees: { amountA: string; amountB: string };
}

export interface DepositParams {
  vault: string;
  amountA: string;
  amountB: string;
  minShares?: string;
}

export interface WithdrawParams {
  vault: string;
  shares: string;
  minAmountA?: string;
  minAmountB?: string;
}

export class CLMClient {
  private client: APIClient;
  private session: Session | null = null;
  private config: ChainConfig;
  
  constructor(options: { chain: string; rpcEndpoint?: string; registryContract?: string }) {
    this.config = {
      ...CHAIN_CONFIGS[options.chain],
      rpcEndpoint: options.rpcEndpoint || CHAIN_CONFIGS[options.chain].rpcEndpoint,
      registryContract: options.registryContract || CHAIN_CONFIGS[options.chain].registryContract
    };
    
    this.client = new APIClient({ url: this.config.rpcEndpoint });
  }
  
  setSession(session: Session): void {
    this.session = session;
  }
  
  // ============ READ METHODS ============
  
  async getVaults(): Promise<VaultInfo[]> {
    const registry = await this.client.v1.chain.get_table_rows({
      code: this.config.registryContract,
      scope: this.config.registryContract,
      table: 'vaults',
      limit: 100
    });
    
    return Promise.all(registry.rows.map(row => this.getVaultInfo(row.contract)));
  }
  
  async getVaultInfo(vaultContract: string): Promise<VaultInfo> {
    const [config, positions, shares] = await Promise.all([
      this.client.v1.chain.get_table_rows({
        code: vaultContract,
        scope: vaultContract,
        table: 'vaultconfig',
        limit: 1
      }),
      this.client.v1.chain.get_table_rows({
        code: vaultContract,
        scope: vaultContract,
        table: 'positions',
        limit: 100
      }),
      this.client.v1.chain.get_table_rows({
        code: vaultContract,
        scope: vaultContract,
        table: 'shares',
        limit: 1
      })
    ]);
    
    const cfg = config.rows[0];
    
    // Calculate TVL from positions
    const tvl = await this.calculateTVL(vaultContract, positions.rows);
    
    // Calculate APR from historical data
    const apr = await this.calculateAPR(vaultContract);
    
    return {
      contract: vaultContract,
      poolId: cfg.pool_id,
      tokenA: { contract: cfg.token_a_contract, symbol: cfg.token_a_symbol },
      tokenB: { contract: cfg.token_b_contract, symbol: cfg.token_b_symbol },
      feeTier: cfg.fee_tier,
      strategyType: JSON.parse(cfg.strategy_config).type,
      totalValueLocked: tvl,
      apr,
      positions: positions.rows,
      shareToken: { 
        contract: vaultContract, 
        symbol: 'CLMSHARE',
        totalSupply: shares.rows[0]?.total_supply || '0'
      },
      fees: {
        management: cfg.management_fee_bps / 100,
        performance: cfg.performance_fee_bps / 100
      },
      paused: cfg.paused
    };
  }
  
  async getUserPositions(account: string): Promise<UserPosition[]> {
    const vaults = await this.getVaults();
    const positions: UserPosition[] = [];
    
    for (const vault of vaults) {
      const userShares = await this.client.v1.chain.get_table_rows({
        code: vault.contract,
        scope: vault.contract,
        table: 'shares',
        lower_bound: account,
        upper_bound: account,
        limit: 1
      });
      
      if (userShares.rows.length > 0 && userShares.rows[0].owner === account) {
        const shares = userShares.rows[0].amount;
        const shareValue = await this.calculateShareValue(vault.contract, shares);
        
        positions.push({
          vault: vault.contract,
          shares,
          shareValue,
          depositedValue: await this.getDepositedValue(vault.contract, account),
          pnl: this.calculatePnL(shareValue, await this.getDepositedValue(vault.contract, account)),
          pendingFees: await this.getPendingFees(vault.contract, account)
        });
      }
    }
    
    return positions;
  }
  
  async previewDeposit(params: DepositParams): Promise<{ shares: string; priceImpact: number }> {
    const vault = await this.getVaultInfo(params.vault);
    
    // Calculate shares based on current vault state
    const totalShares = BigInt(vault.shareToken.totalSupply);
    const totalValueA = BigInt(vault.totalValueLocked.amountA);
    const totalValueB = BigInt(vault.totalValueLocked.amountB);
    
    const depositA = BigInt(params.amountA);
    const depositB = BigInt(params.amountB);
    
    let sharesToMint: bigint;
    if (totalShares === 0n) {
      // First deposit - sqrt of product
      sharesToMint = this.sqrt(depositA * depositB);
    } else {
      // Proportional to existing shares
      const shareA = (depositA * totalShares) / totalValueA;
      const shareB = (depositB * totalShares) / totalValueB;
      sharesToMint = shareA < shareB ? shareA : shareB;
    }
    
    return {
      shares: sharesToMint.toString(),
      priceImpact: 0.1 // Simplified - would calculate from pool state
    };
  }
  
  async previewWithdraw(params: WithdrawParams): Promise<{ amountA: string; amountB: string }> {
    return this.calculateShareValue(params.vault, params.shares);
  }
  
  // ============ WRITE METHODS ============
  
  async deposit(params: DepositParams): Promise<string> {
    if (!this.session) throw new Error('Session not set');
    
    const vault = await this.getVaultInfo(params.vault);
    
    // Build transfer actions
    const actions = [
      {
        account: vault.tokenA.contract,
        name: 'transfer',
        authorization: [this.session.permissionLevel],
        data: {
          from: this.session.actor,
          to: params.vault,
          quantity: params.amountA,
          memo: 'deposit'
        }
      },
      {
        account: vault.tokenB.contract,
        name: 'transfer',
        authorization: [this.session.permissionLevel],
        data: {
          from: this.session.actor,
          to: params.vault,
          quantity: params.amountB,
          memo: 'deposit'
        }
      }
    ];
    
    const result = await this.session.transact({ actions });
    return result.response?.transaction_id || '';
  }
  
  async withdraw(params: WithdrawParams): Promise<string> {
    if (!this.session) throw new Error('Session not set');
    
    const action = {
      account: params.vault,
      name: 'withdraw',
      authorization: [this.session.permissionLevel],
      data: {
        owner: this.session.actor,
        shares: params.shares,
        min_a: params.minAmountA || '0',
        min_b: params.minAmountB || '0'
      }
    };
    
    const result = await this.session.transact({ action });
    return result.response?.transaction_id || '';
  }
  
  async claimFees(vault: string): Promise<string> {
    if (!this.session) throw new Error('Session not set');
    
    const action = {
      account: vault,
      name: 'claimfees',
      authorization: [this.session.permissionLevel],
      data: {
        owner: this.session.actor
      }
    };
    
    const result = await this.session.transact({ action });
    return result.response?.transaction_id || '';
  }
  
  // ============ UTILITY METHODS ============
  
  private async calculateTVL(vault: string, positions: any[]): Promise<any> {
    // Implementation would aggregate position values
    return { amountA: '0', amountB: '0', usdValue: 0 };
  }
  
  private async calculateAPR(vault: string): Promise<{ fees: number; total: number }> {
    // Implementation would use historical snapshots
    return { fees: 0, total: 0 };
  }
  
  private async calculateShareValue(vault: string, shares: string): Promise<any> {
    // Implementation would calculate proportional value
    return { amountA: '0', amountB: '0', usdValue: 0 };
  }
  
  private sqrt(value: bigint): bigint {
    if (value < 0n) throw new Error('Square root of negative number');
    if (value === 0n) return 0n;
    let z = value;
    let x = value / 2n + 1n;
    while (x < z) {
      z = x;
      x = (value / x + x) / 2n;
    }
    return z;
  }
}

export default CLMClient;
```

---

## Initial codebase structure

```
alcor-clm/
├── README.md
├── package.json
├── turbo.json                          # Monorepo config
│
├── contracts/                          # Smart contracts (C++)
│   ├── clm.vault/
│   │   ├── clm.vault.cpp              # Main vault contract
│   │   ├── clm.vault.hpp              # Header with structures
│   │   ├── clm.vault.abi              # Generated ABI
│   │   └── Makefile
│   │
│   ├── clm.registry/
│   │   ├── clm.registry.cpp           # Registry contract
│   │   ├── clm.registry.hpp
│   │   └── Makefile
│   │
│   ├── libs/
│   │   ├── alcor_math.hpp             # Tick/price math utilities
│   │   ├── alcor_types.hpp            # Shared type definitions
│   │   └── safe_math.hpp              # Overflow-safe arithmetic
│   │
│   └── tests/
│       ├── vault_tests.cpp
│       └── integration_tests.cpp
│
├── strategies/                         # WASM strategy modules
│   ├── assembly/                       # AssemblyScript source
│   │   ├── strategies/
│   │   │   ├── dynamic-range.ts
│   │   │   ├── bollinger-bands.ts
│   │   │   ├── static-range.ts
│   │   │   ├── trailing-stop.ts
│   │   │   └── mean-reversion.ts
│   │   │
│   │   ├── lib/
│   │   │   ├── math.ts                # Tick/price calculations
│   │   │   ├── indicators.ts          # Technical indicators
│   │   │   └── types.ts               # Shared types
│   │   │
│   │   └── index.ts                   # Strategy exports
│   │
│   ├── build/                         # Compiled WASM output
│   │   ├── dynamic-range.wasm
│   │   └── ...
│   │
│   ├── tests/
│   │   └── strategy.test.ts
│   │
│   ├── asconfig.json
│   └── package.json
│
├── keeper/                            # Keeper service (TypeScript)
│   ├── src/
│   │   ├── index.ts                   # Entry point
│   │   ├── config.ts                  # Chain configurations
│   │   │
│   │   ├── monitors/
│   │   │   ├── price-monitor.ts       # Alcor price feeds
│   │   │   ├── position-monitor.ts    # Vault position tracking
│   │   │   └── health-monitor.ts      # System health checks
│   │   │
│   │   ├── executor/
│   │   │   ├── strategy-executor.ts   # WASM strategy runner
│   │   │   ├── transaction-executor.ts # Blockchain tx submission
│   │   │   └── resource-manager.ts    # CPU/NET management
│   │   │
│   │   ├── services/
│   │   │   ├── rebalancer.ts          # Rebalance orchestration
│   │   │   ├── compounder.ts          # Fee compounding
│   │   │   └── emergency.ts           # Emergency actions
│   │   │
│   │   └── utils/
│   │       ├── logger.ts
│   │       ├── metrics.ts             # Prometheus metrics
│   │       └── alerts.ts              # Discord/Slack alerts
│   │
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── package.json
│   └── tsconfig.json
│
├── sdk/                               # Client SDK
│   ├── src/
│   │   ├── index.ts                   # Main exports
│   │   ├── client.ts                  # CLMClient class
│   │   ├── types.ts                   # TypeScript interfaces
│   │   │
│   │   ├── read/
│   │   │   ├── vaults.ts              # Vault queries
│   │   │   ├── positions.ts           # Position queries
│   │   │   └── analytics.ts           # APR/TVL calculations
│   │   │
│   │   └── write/
│   │       ├── deposit.ts
│   │       ├── withdraw.ts
│   │       └── claim.ts
│   │
│   ├── package.json                   # @alcorclm/sdk
│   └── tsconfig.json
│
├── web/                               # Frontend application
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   │
│   │   ├── components/
│   │   │   ├── VaultCard.tsx
│   │   │   ├── DepositModal.tsx
│   │   │   ├── WithdrawModal.tsx
│   │   │   ├── PositionChart.tsx
│   │   │   └── ChainSelector.tsx
│   │   │
│   │   ├── hooks/
│   │   │   ├── useWallet.ts           # WharfKit integration
│   │   │   ├── useVaults.ts
│   │   │   └── usePositions.ts
│   │   │
│   │   ├── pages/
│   │   │   ├── Vaults.tsx
│   │   │   ├── VaultDetail.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   └── Analytics.tsx
│   │   │
│   │   └── lib/
│   │       ├── clm-client.ts          # SDK instance
│   │       └── chains.ts              # Chain configs
│   │
│   ├── package.json
│   ├── vite.config.ts
│   └── tailwind.config.js
│
├── api/                               # Analytics API
│   ├── src/
│   │   ├── index.ts
│   │   ├── routes/
│   │   │   ├── vaults.ts
│   │   │   ├── positions.ts
│   │   │   └── analytics.ts
│   │   │
│   │   └── services/
│   │       ├── indexer.ts             # Hyperion integration
│   │       └── calculator.ts          # APR/IL calculations
│   │
│   ├── prisma/
│   │   └── schema.prisma              # Database schema
│   │
│   ├── Dockerfile
│   └── package.json
│
├── docs/
│   ├── architecture.md
│   ├── contracts.md
│   ├── strategies.md
│   ├── keeper-operation.md
│   └── sdk-reference.md
│
└── deploy/
    ├── mainnet/
    │   ├── eos.config.json
    │   ├── wax.config.json
    │   └── telos.config.json
    │
    ├── testnet/
    │   ├── jungle.config.json
    │   └── wax-testnet.config.json
    │
    └── scripts/
        ├── deploy-contracts.sh
        ├── initialize-vault.sh
        └── register-keeper.sh
```

---

## Key implementation considerations

### Antelope-specific adaptations from Steer Protocol

**Position storage differs fundamentally**: Steer uses ERC-721 NFTs for position tracking, but Alcor stores positions as table rows scoped by pool ID. The vault contract must maintain its own position tracking table that references Alcor position IDs, since positions cannot be transferred like NFTs.

**Resource management replaces gas optimization**: Instead of gas price monitoring, the keeper service must manage CPU/NET through PowerUp (EOS) or staking (WAX/Telos). The ResourceManager class handles automatic resource acquisition when reserves run low, with chain-specific implementations.

**Transaction finality is faster**: Antelope's **0.5-second block times** mean rebalances execute much faster than on Ethereum. This enables more responsive strategies but also requires careful rate limiting to avoid excessive rebalancing that crystallizes impermanent loss.

**No protocol fee by default**: Alcor doesn't take protocol fees, so **100% of swap fees go to LPs**. This significantly improves vault APRs compared to Uniswap V3-based systems where protocol fees reduce LP returns.

### Security architecture

The contract implements a multi-tier access control system:

- **Admin**: Can pause/unpause, update strategy configs, enable emergency mode
- **Keepers**: Can execute rebalance and compound actions within defined parameters
- **Users**: Can deposit, withdraw, and claim fees

Circuit breakers prevent runaway rebalancing through **maximum daily rebalances** (default: 5), **minimum rebalance intervals** (default: 1 hour), and **maximum slippage thresholds** (default: 2%). The emergency exit function allows admins to close all positions and return pro-rata tokens to shareholders if critical issues arise.

### Multi-chain deployment strategy

Deploy contracts using consistent account names across chains where possible (`clm.vault`, `clm.registry`). The keeper service runs a single instance monitoring all chains, with chain-specific configuration for RPC endpoints, vault addresses, and resource management strategies. The SDK auto-detects chain from the connected wallet session and routes requests appropriately.

---

## Development roadmap

**Phase 1 (Weeks 1-4)**: Core contract development and testing on Jungle testnet. Implement vault deposit/withdraw, Alcor position integration, and basic static range strategy.

**Phase 2 (Weeks 5-8)**: Keeper service development with dynamic range and Bollinger band strategies. Deploy to WAX testnet for broader testing with real Alcor pools.

**Phase 3 (Weeks 9-12)**: SDK and web application development. Security audit of contracts. Beta launch on WAX mainnet with limited TVL caps.

**Phase 4 (Weeks 13-16)**: Multi-chain expansion to EOS and Telos. Advanced strategy development (GARCH, delta-neutral). Full production launch.

This architecture provides a foundation for building Steer Protocol-equivalent functionality on Antelope chains, adapted to leverage Alcor's concentrated liquidity infrastructure while respecting the unique characteristics of account-based blockchains. The modular design allows strategies to evolve independently of the core vault infrastructure, and the multi-chain approach maximizes reach across the Antelope ecosystem.