export function config(): string {
  return `{"title":"Trailing Stop","type":"object","properties":{"offsetPercent":{"type":"number","default":5}}}`;
}
export function initialize(_: string): void {}
export function execute(_: string, __: string): string {
  return `{"action":"none","reason":"stub"}`;
}
