export class HealthMonitor {
  lastOk = Date.now();
  heartbeat(): void {
    this.lastOk = Date.now();
  }
}
