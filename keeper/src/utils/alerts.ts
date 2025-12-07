export class AlertManager {
  sendAlert(level: "info" | "error", message: string, err?: unknown): void {
    console.log(`[alert:${level}] ${message}`, err || "");
  }
}
