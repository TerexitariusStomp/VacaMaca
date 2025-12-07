export function config(): string {
  return `{"title":"Static Range","type":"object","properties":{"tickLower":{"type":"integer"},"tickUpper":{"type":"integer"}}}`;
}

export function initialize(_: string): void {}

export function execute(_: string, __: string): string {
  return `{"action":"none","reason":"static"}`;
}
