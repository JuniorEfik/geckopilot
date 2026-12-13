import { describe, expect, it } from "vitest";
import { isMonitoringAuthorized, monitoringInputSchema } from "@/modules/monitoring/security";

describe("Netlify monitoring request security", () => {
  it("requires a wallet for manual runs", () => {
    expect(monitoringInputSchema.safeParse({ trigger: "manual" }).success).toBe(false);
    expect(monitoringInputSchema.safeParse({ trigger: "scheduled" }).success).toBe(true);
  });

  it("checks the complete credential", () => {
    expect(isMonitoringAuthorized("Bearer correct-secret", "correct-secret")).toBe(true);
    expect(isMonitoringAuthorized("Bearer correct-secrex", "correct-secret")).toBe(false);
    expect(isMonitoringAuthorized(null, "correct-secret")).toBe(false);
  });
});
