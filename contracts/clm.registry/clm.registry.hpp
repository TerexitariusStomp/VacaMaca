#pragma once
#include <eosio/eosio.hpp>
#include <string>

using namespace eosio;

struct [[eosio::table]] vaultrow {
    uint64_t id;
    name     contract;
    std::string strategy_type;
    bool     active;
    uint64_t primary_key() const { return id; }
};

class [[eosio::contract("clm.registry")]] clmregistry : public contract {
public:
    using contract::contract;
    clmregistry(name receiver, name code, datastream<const char*> ds)
        : contract(receiver, code, ds), _vaults(receiver, receiver.value) {}

    [[eosio::action]]
    void regvault(name admin, name vault, std::string strategy_type);

    [[eosio::action]]
    void setactive(name admin, uint64_t id, bool active);

private:
    void require_admin(name admin) const { check(admin == get_self(), "admin only"); }
    typedef eosio::multi_index<"vaults"_n, vaultrow> vaults_table;
    vaults_table _vaults;
};
