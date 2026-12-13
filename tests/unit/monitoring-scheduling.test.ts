import { describe, expect, it } from "vitest";
import { MONITORING_RUN_STALE_MS, shouldClaimMonitoringRun } from "@/modules/monitoring/scheduling";

const now = new Date("2026-12-13T12:00:00.000Z");
const run = (status: string, ageMs: number) => ({ status, startedAt: new Date(now.getTime() - ageMs) });

describe("Netlify monitoring schedule claims", () => {
  it("claims wallets without a previous run", () => {
    expect(shouldClaimMonitoringRun(undefined, { intervalMinutes: 60, respectInterval: true, now })).toBe(true);
  });

  it("honors each wallet interval", () => {
    expect(shouldClaimMonitoringRun(run("completed", 29 * 60_000), { intervalMinutes: 30, respectInterval: true, now })).toBe(false);
    expect(shouldClaimMonitoringRun(run("completed", 30 * 60_000), { intervalMinutes: 30, respectInterval: true, now })).toBe(true);
  });

  it("allows manual runs before the interval elapsed", () => {
    expect(shouldClaimMonitoringRun(run("completed", 60_000), { intervalMinutes: 60, respectInterval: false, now })).toBe(true);
  });

  it("prevents overlapping active runs", () => {
    expect(shouldClaimMonitoringRun(run("running", 60_000), { intervalMinutes: 15, respectInterval: false, now })).toBe(false);
  });

  it("recovers stale runs once they are due", () => {
    expect(shouldClaimMonitoringRun(run("running", MONITORING_RUN_STALE_MS + 60_000), { intervalMinutes: 15, respectInterval: true, now })).toBe(true);
  });
});
