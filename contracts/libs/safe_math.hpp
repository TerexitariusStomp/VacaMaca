#pragma once
#include <eosio/eosio.hpp>

template<typename T>
T safe_add(T a, T b) {
    eosio::check(b <= std::numeric_limits<T>::max() - a, "overflow");
    return a + b;
}

template<typename T>
T safe_sub(T a, T b) {
    eosio::check(b <= a, "underflow");
    return a - b;
}
