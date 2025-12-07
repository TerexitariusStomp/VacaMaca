#include "clm.vault.hpp"
#include "../libs/safe_math.hpp"
#include <eosio/transaction.hpp>
#include <cmath>

clmvault::clmvault(name receiver, name code, datastream<const char*> ds)
    : contract(receiver, code, ds),
      _config(receiver, receiver.value),
      _state(receiver, receiver.value),
      _shares(receiver, receiver.value),
      _positions(receiver, receiver.value),
      _keepers(receiver, receiver.value),
      _snaps(receiver, receiver.value) {}

void clmvault::require_admin(name admin) const {
    auto cfg = _config.get();
    check(admin == cfg.admin, "admin required");
}

void clmvault::require_keeper(name keeper) const {
    auto it = _keepers.find(keeper.value);
    check(it != _keepers.end() && it->active, "keeper not authorized");
}

void clmvault::on_transfer(name from, name to, asset quantity, std::string memo) {
    if (to != get_self() || from == get_self()) return;
    check(memo == "deposit", "unsupported memo");
    auto cfg = _config.get();
    check(!cfg.paused, "vault paused");
    auto st = _state.get_or_default(vaultstate{
        .total_a = asset{0, cfg.token_a_symbol},
        .total_b = asset{0, cfg.token_b_symbol},
        .total_shares = asset{0, cfg.share_symbol},
        .fee_pool_a = asset{0, cfg.token_a_symbol},
        .fee_pool_b = asset{0, cfg.token_b_symbol}
    });

    bool is_a = quantity.symbol == cfg.token_a_symbol && get_first_receiver() == cfg.token_a_contract;
    bool is_b = quantity.symbol == cfg.token_b_symbol && get_first_receiver() == cfg.token_b_contract;
    check(is_a || is_b, "token not accepted");

    asset amount_a = is_a ? quantity : asset{0, cfg.token_a_symbol};
    asset amount_b = is_b ? quantity : asset{0, cfg.token_b_symbol};

    auto shares_out = calculate_shares_for_deposit(amount_a, amount_b);
    check(shares_out.amount > 0, "zero shares");
    mint_shares(from, shares_out);

    st.total_a += amount_a;
    st.total_b += amount_b;
    st.total_shares += shares_out;
    _state.set(st, get_self());
}

void clmvault::withdraw(name owner, asset shares, asset min_a, asset min_b) {
    require_auth(owner);
    auto cfg = _config.get();
    check(!cfg.paused, "vault paused");
    auto tokens = calculate_tokens_for_shares(shares);
    check(tokens.first >= min_a && tokens.second >= min_b, "slippage too high");
    burn_shares(owner, shares);

    action(
        permission_level{get_self(), "active"_n},
        cfg.token_a_contract,
        "transfer"_n,
        std::make_tuple(get_self(), owner, tokens.first, std::string("withdraw"))
    ).send();
    action(
        permission_level{get_self(), "active"_n},
        cfg.token_b_contract,
        "transfer"_n,
        std::make_tuple(get_self(), owner, tokens.second, std::string("withdraw"))
    ).send();

    auto st = _state.get();
    st.total_a -= tokens.first;
    st.total_b -= tokens.second;
    st.total_shares -= shares;
    _state.set(st, get_self());
}

void clmvault::claimfees(name owner) {
    require_auth(owner);
    auto cfg = _config.get();
    auto st = _state.get();
    check(st.total_shares.amount > 0, "no shares issued");

    auto it = _shares.find(owner.value);
    check(it != _shares.end(), "no shares for owner");
    auto user_shares = it->amount;

    int128_t payout_a = (int128_t)st.fee_pool_a.amount * user_shares.amount / st.total_shares.amount;
    int128_t payout_b = (int128_t)st.fee_pool_b.amount * user_shares.amount / st.total_shares.amount;

    asset out_a{(int64_t)payout_a, cfg.token_a_symbol};
    asset out_b{(int64_t)payout_b, cfg.token_b_symbol};

    st.fee_pool_a -= out_a;
    st.fee_pool_b -= out_b;
    _state.set(st, get_self());

    if (out_a.amount > 0) {
        action(
            permission_level{get_self(), "active"_n},
            cfg.token_a_contract,
            "transfer"_n,
            std::make_tuple(get_self(), owner, out_a, std::string("claim fees"))
        ).send();
    }
    if (out_b.amount > 0) {
        action(
            permission_level{get_self(), "active"_n},
            cfg.token_b_contract,
            "transfer"_n,
            std::make_tuple(get_self(), owner, out_b, std::string("claim fees"))
        ).send();
    }
}

void clmvault::rebalance(name keeper, int32_t new_tick_lower, int32_t new_tick_upper,
                         std::vector<uint64_t> positions_to_close, std::string) {
    require_keeper(keeper);
    auto cfg = _config.get();
    check(!cfg.paused, "vault paused");
    check((uint32_t)current_time_point().sec_since_epoch() - cfg.last_rebalance >= cfg.min_rebalance_interval,
          "rebalance too soon");

    // Close positions bookkeeping
    for (auto pid : positions_to_close) {
        close_alcor_position(pid);
    }
    // Open new base position using available balances (simplified: use totals)
    auto st = _state.get();
    open_alcor_position(new_tick_lower, new_tick_upper, st.total_a, st.total_b);
    cfg.last_rebalance = current_time_point().sec_since_epoch();
    _config.set(cfg, get_self());
}

void clmvault::compound(name keeper) {
    require_keeper(keeper);
    auto st = _state.get();
    st.total_a += st.fee_pool_a;
    st.total_b += st.fee_pool_b;
    st.fee_pool_a.amount = 0;
    st.fee_pool_b.amount = 0;
    _state.set(st, get_self());
}

void clmvault::init(uint64_t pool_id, name token_a_contract, symbol token_a_symbol,
                    name token_b_contract, symbol token_b_symbol, std::string strategy_config,
                    uint16_t management_fee_bps, uint16_t performance_fee_bps, name admin) {
    require_auth(get_self());
    check(!_config.exists(), "already initialized");
    vaultconfig cfg{
        .pool_id = pool_id,
        .token_a_contract = token_a_contract,
        .token_a_symbol = token_a_symbol,
        .token_b_contract = token_b_contract,
        .token_b_symbol = token_b_symbol,
        .fee_tier = 0,
        .strategy_config = strategy_config,
        .management_fee_bps = management_fee_bps,
        .performance_fee_bps = performance_fee_bps,
        .admin = admin,
        .paused = false,
        .last_rebalance = 0,
        .min_rebalance_interval = 3600,
        .share_symbol = symbol("CLMSHARE", token_a_symbol.precision())
    };
    _config.set(cfg, get_self());
    _state.set(vaultstate{
        .total_a = asset{0, token_a_symbol},
        .total_b = asset{0, token_b_symbol},
        .total_shares = asset{0, cfg.share_symbol},
        .fee_pool_a = asset{0, token_a_symbol},
        .fee_pool_b = asset{0, token_b_symbol}
    }, get_self());
}

void clmvault::setstrategy(name admin, std::string new_config) {
    require_auth(admin);
    require_admin(admin);
    auto cfg = _config.get();
    cfg.strategy_config = new_config;
    _config.set(cfg, get_self());
}

void clmvault::setkeeper(name admin, name keeper, bool active) {
    require_auth(admin);
    require_admin(admin);
    auto it = _keepers.find(keeper.value);
    if (it == _keepers.end()) {
        _keepers.emplace(admin, [&](auto& row) {
            row.keeper = keeper;
            row.active = active;
        });
    } else {
        _keepers.modify(it, admin, [&](auto& row) {
            row.active = active;
        });
    }
}

void clmvault::pause(name admin) {
    require_auth(admin);
    require_admin(admin);
    auto cfg = _config.get();
    cfg.paused = true;
    _config.set(cfg, get_self());
}

void clmvault::unpause(name admin) {
    require_auth(admin);
    require_admin(admin);
    auto cfg = _config.get();
    cfg.paused = false;
    _config.set(cfg, get_self());
}

void clmvault::emergencyexit(name admin) {
    require_auth(admin);
    require_admin(admin);
    for (auto itr = _positions.begin(); itr != _positions.end();) {
        itr = _positions.erase(itr);
    }
}

void clmvault::mint_shares(name to, asset amount) {
    auto it = _shares.find(to.value);
    if (it == _shares.end()) {
        _shares.emplace(get_self(), [&](auto& row) {
            row.owner = to;
            row.amount = amount;
            row.deposit_time = current_time_point().sec_since_epoch();
        });
    } else {
        _shares.modify(it, same_payer, [&](auto& row) {
            row.amount += amount;
        });
    }
}

void clmvault::burn_shares(name from, asset amount) {
    auto it = _shares.find(from.value);
    check(it != _shares.end(), "no shares");
    _shares.modify(it, same_payer, [&](auto& row) {
        row.amount -= amount;
    });
}

asset clmvault::calculate_shares_for_deposit(asset amount_a, asset amount_b) {
    auto cfg = _config.get();
    auto st = _state.get_or_default(vaultstate{
        .total_a = asset{0, cfg.token_a_symbol},
        .total_b = asset{0, cfg.token_b_symbol},
        .total_shares = asset{0, cfg.share_symbol},
        .fee_pool_a = asset{0, cfg.token_a_symbol},
        .fee_pool_b = asset{0, cfg.token_b_symbol}
    });

    if (st.total_shares.amount == 0) {
        int64_t product = (int64_t)amount_a.amount * (int64_t)amount_b.amount;
        int64_t root = (int64_t)std::sqrt((long double)product);
        return asset{root, cfg.share_symbol};
    }

    check(st.total_a.amount > 0 && st.total_b.amount > 0, "invalid pool totals");
    int128_t share_from_a = (int128_t)amount_a.amount * st.total_shares.amount / st.total_a.amount;
    int128_t share_from_b = (int128_t)amount_b.amount * st.total_shares.amount / st.total_b.amount;
    int64_t minted = (int64_t)std::min(share_from_a, share_from_b);
    return asset{minted, cfg.share_symbol};
}

std::pair<asset, asset> clmvault::calculate_tokens_for_shares(asset shares) {
    auto cfg = _config.get();
    auto st = _state.get();
    check(st.total_shares.amount > 0, "no shares issued");
    int128_t amount_a = (int128_t)st.total_a.amount * shares.amount / st.total_shares.amount;
    int128_t amount_b = (int128_t)st.total_b.amount * shares.amount / st.total_shares.amount;
    return {
        asset{(int64_t)amount_a, cfg.token_a_symbol},
        asset{(int64_t)amount_b, cfg.token_b_symbol}
    };
}

void clmvault::open_alcor_position(int32_t tick_lower, int32_t tick_upper, asset amount_a, asset amount_b) {
    auto cfg = _config.get();
    std::string memo = "openpos#" + std::to_string(cfg.pool_id) + "#" + std::to_string(tick_lower) + "#" + std::to_string(tick_upper);
    action(
        permission_level{get_self(), "active"_n},
        cfg.token_a_contract,
        "transfer"_n,
        std::make_tuple(get_self(), name("swap.alcor"), amount_a, memo)
    ).send();
    action(
        permission_level{get_self(), "active"_n},
        cfg.token_b_contract,
        "transfer"_n,
        std::make_tuple(get_self(), name("swap.alcor"), amount_b, memo)
    ).send();

    auto id = _positions.available_primary_key();
    _positions.emplace(get_self(), [&](auto& row) {
        row.id = id;
        row.alcor_position_id = id;
        row.tick_lower = tick_lower;
        row.tick_upper = tick_upper;
        row.liquidity = 0;
        row.fees_a_uncollected = asset{0, cfg.token_a_symbol};
        row.fees_b_uncollected = asset{0, cfg.token_b_symbol};
        row.position_type = "base";
    });
}

void clmvault::close_alcor_position(uint64_t position_id) {
    auto it = _positions.find(position_id);
    if (it != _positions.end()) {
        _positions.erase(it);
    }
}

void clmvault::collect_alcor_fees(uint64_t position_id) {
    auto cfg = _config.get();
    auto st = _state.get();
    auto it = _positions.find(position_id);
    check(it != _positions.end(), "position not found");
    st.fee_pool_a += it->fees_a_uncollected;
    st.fee_pool_b += it->fees_b_uncollected;
    _positions.modify(it, same_payer, [&](auto& row) {
        row.fees_a_uncollected.amount = 0;
        row.fees_b_uncollected.amount = 0;
    });
    _state.set(st, get_self());
}
