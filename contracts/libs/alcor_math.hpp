#pragma once
#include <cmath>

inline int32_t price_to_tick(double price) {
    return static_cast<int32_t>(std::floor(std::log(price) / std::log(1.0001)));
}

inline double tick_to_price(int32_t tick) {
    return std::pow(1.0001, static_cast<double>(tick));
}
