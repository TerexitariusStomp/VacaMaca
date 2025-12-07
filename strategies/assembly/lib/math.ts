export function priceToTick(price: f64): i32 {
  return i32(Math.floor(Math.log(price) / Math.log(1.0001)));
}

export function tickToPrice(tick: i32): f64 {
  return Math.pow(1.0001, f64(tick));
}

export function roundToTickSpacing(tick: i32, spacing: i32): i32 {
  return i32(Math.floor(f64(tick) / f64(spacing))) * spacing;
}

export function sqrtPriceToPrice(_: string): f64 {
  // Convert Q64.64 sqrt price to price (approximate, JS number)
  const q = f64(parseFloat(_.toString()));
  const ratio = q / Math.pow(2, 64);
  return ratio * ratio;
}
