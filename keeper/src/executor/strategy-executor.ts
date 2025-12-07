import { readFileSync } from "fs";
import { join } from "path";

export interface StrategyModule {
  initialize(config: string): void;
  execute(contextJson: string, priceDataJson: string): string;
}

export async function loadStrategy(type: string): Promise<StrategyModule> {
  // Prefer WASM if present; fall back to JS stubs
  try {
    const wasmFile = type === "dynamic" ? "dynamic-range.wasm" : "static-range.wasm";
    const wasmBytes = loadWasm(wasmFile);
    const { instance } = await WebAssembly.instantiate(wasmBytes, {});
    const wasmExports = instance.exports as unknown as StrategyModule;
    if (wasmExports.execute) return wasmExports;
  } catch (e) {
    // ignore and use JS
  }
  if (type === "dynamic") {
    return await import("../strategies/dynamic");
  }
  return await import("../strategies/static");
}

export function executeStrategy(mod: StrategyModule, context: any, priceData: any) {
  return JSON.parse(mod.execute(JSON.stringify(context), JSON.stringify(priceData)));
}

export function loadWasm(file: string): Uint8Array {
  return readFileSync(join(__dirname, "../../strategies/build", file));
}
