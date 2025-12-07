export function initialize(_: string): void {}
export function execute(): string {
  return JSON.stringify({ action: "none", reason: "static" });
}
