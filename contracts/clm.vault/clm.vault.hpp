#pragma once
#include <eosio/eosio.hpp>
#include <eosio/asset.hpp>
#include <string>
#include "../libs/alcor_types.hpp"

using namespace eosio;

struct [[eosio::table]] vaultconfig {
    uint64_t    pool_id;
    name        token_a_contract;
    symbol      token_a_symbol;
    name        token_b_contract;
    symbol      token_b_symbol;
    uint32_t    fee_tier;
    std::string strategy_config;
    uint16_t    management_fee_bps;
    uint16_t    performance_fee_bps;
    name        admin;
    bool        paused = false;
    uint32_t    last_rebalance = 0;
    uint32_t    min_rebalance_interval = 3600;
    symbol      share_symbol;
    uint64_t primary_key() const { return pool_id; }
};

struct [[eosio::table]] vaultstate {
    asset total_a;
    asset total_b;
    asset total_shares;
    asset fee_pool_a;
    asset fee_pool_b;
};

struct [[eosio::table]] shares {
    name     owner;
    asset    amount;
    uint64_t deposit_time;
    uint64_t primary_key() const { return owner.value; }
};

struct [[eosio::table]] positions {
    uint64_t    id;
    uint64_t    alcor_position_id;
    int32_t     tick_lower;
    int32_t     tick_upper;
    uint128_t   liquidity;
    asset       fees_a_uncollected;
    asset       fees_b_uncollected;
    std::string position_type;
    uint64_t primary_key() const { return id; }
};

struct [[eosio::table]] keepers {
    name     keeper;
    bool     active = false;
    uint64_t successful_rebalances = 0;
    uint64_t failed_rebalances = 0;
    uint32_t last_action = 0;
    uint64_t primary_key() const { return keeper.value; }
};

struct [[eosio::table]] snapshots {
    uint64_t  id;
    uint32_t  timestamp;
    asset     total_a;
    asset     total_b;
    asset     total_shares;
    int32_t   current_tick;
    uint128_t sqrt_price_x64;
    uint64_t primary_key() const { return id; }
};

class [[eosio::contract("clm.vault")]] clmvault : public contract {
public:
    using contract::contract;
    clmvault(name receiver, name code, datastream<const char*> ds);

    [[eosio::on_notify("*::transfer")]]
    void on_transfer(name from, name to, asset quantity, std::string memo);

    [[eosio::action]]
    void withdraw(name owner, asset shares, asset min_a, asset min_b);

    [[eosio::action]]
    void claimfees(name owner);

    [[eosio::action]]
    void rebalance(name keeper, int32_t new_tick_lower, int32_t new_tick_upper,
                   std::vector<uint64_t> positions_to_close, std::string strategy_proof);

    [[eosio::action]]
    void compound(name keeper);

    [[eosio::action]]
    void init(uint64_t pool_id, name token_a_contract, symbol token_a_symbol,
              name token_b_contract, symbol token_b_symbol, std::string strategy_config,
              uint16_t management_fee_bps, uint16_t performance_fee_bps, name admin);

    [[eosio::action]]
    void setstrategy(name admin, std::string new_config);

    [[eosio::action]]
    void setkeeper(name admin, name keeper, bool active);

    [[eosio::action]]
    void pause(name admin);

    [[eosio::action]]
    void unpause(name admin);

    [[eosio::action]]
    void emergencyexit(name admin);

private:
    void require_admin(name admin) const;
    void require_keeper(name keeper) const;
    void mint_shares(name to, asset amount);
    void burn_shares(name from, asset amount);
    asset calculate_shares_for_deposit(asset amount_a, asset amount_b);
    std::pair<asset, asset> calculate_tokens_for_shares(asset shares);
    void open_alcor_position(int32_t tick_lower, int32_t tick_upper, asset amount_a, asset amount_b);
    void close_alcor_position(uint64_t position_id);
    void collect_alcor_fees(uint64_t position_id);

    typedef singleton<"vaultconfig"_n, vaultconfig> config_singleton;
    config_singleton _config;
    typedef singleton<"vaultstate"_n, vaultstate> state_singleton;
    state_singleton _state;
    typedef eosio::multi_index<"shares"_n, shares> shares_table;
    shares_table _shares;
    typedef eosio::multi_index<"positions"_n, positions> positions_table;
    positions_table _positions;
    typedef eosio::multi_index<"keepers"_n, keepers> keepers_table;
    keepers_table _keepers;
    typedef eosio::multi_index<"snapshots"_n, snapshots> snaps_table;
    snaps_table _snaps;
};
