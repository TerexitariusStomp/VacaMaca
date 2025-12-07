export function config(): string {
  return `{"title":"Bollinger Bands","type":"object","properties":{"period":{"type":"integer","default":20},"multiplier":{"type":"number","default":2}}}`;
}
export function initialize(_: string): void {}
export function execute(_: string, __: string): string {
  return `{"action":"none","reason":"stub"}`;
}
