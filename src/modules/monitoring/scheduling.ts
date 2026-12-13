export const MONITORING_RUN_STALE_MS = 15 * 60_000;

interface MonitoringRunTiming {
  status: string;
  startedAt: Date;
}

export function shouldClaimMonitoringRun(latest: MonitoringRunTiming | undefined, options: { intervalMinutes: number; respectInterval: boolean; now: Date }) {
  if (!latest) return true;
  const age = options.now.getTime() - latest.startedAt.getTime();
  if (latest.status === "running" && age < MONITORING_RUN_STALE_MS) return false;
  return !options.respectInterval || age >= options.intervalMinutes * 60_000;
}
