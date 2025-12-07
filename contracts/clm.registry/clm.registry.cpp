#include "clm.registry.hpp"

void clmregistry::regvault(name admin, name vault, std::string strategy_type) {
    require_auth(admin);
    require_admin(admin);
    _vaults.emplace(admin, [&](auto& row) {
        row.id = _vaults.available_primary_key();
        row.contract = vault;
        row.strategy_type = strategy_type;
        row.active = true;
    });
}

void clmregistry::setactive(name admin, uint64_t id, bool active) {
    require_auth(admin);
    require_admin(admin);
    auto it = _vaults.find(id);
    check(it != _vaults.end(), "vault not found");
    _vaults.modify(it, admin, [&](auto& row) {
        row.active = active;
    });
}
