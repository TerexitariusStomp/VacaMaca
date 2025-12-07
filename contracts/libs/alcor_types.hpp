#pragma once
#include <eosio/eosio.hpp>
#include <eosio/asset.hpp>

struct alcor_pool_slot {
    __int128 sqrtPriceX64;
    int32_t tick;
};

struct alcor_pool_row {
    uint64_t id;
    bool active;
    eosio::extended_asset tokenA;
    eosio::extended_asset tokenB;
    uint32_t fee;
    alcor_pool_slot currSlot;
    __int128 liquidity;
    uint64_t primary_key() const { return id; }
};
