export function config(): string {
  return `{"title":"Mean Reversion","type":"object","properties":{"lookback":{"type":"integer","default":24}}}`;
}
export function initialize(_: string): void {}
export function execute(_: string, __: string): string {
  return `{"action":"none","reason":"stub"}`;
}
