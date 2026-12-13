import { describe, expect, it } from "vitest";
import { generateReportWithRetry } from "@/modules/investigations/report-generation";
import type { InvestigationReport } from "@/modules/investigations/types";

const report: InvestigationReport = {
  executiveSummary: "A valid evidence-backed summary.",
  affectedAssets: ["SOL"],
  observedChanges: [{ description: "Observed exposure changed.", evidenceIds: ["250a4b9b-bebe-4f2a-9a44-8723da4d7bbe"] }],
  riskAssessment: "Concentration risk is elevated.",
  policyImpact: ["Single-token ceiling breached."],
  recommendedResponse: ["Review current evidence."],
  unverifiedHypotheses: [],
  limitations: ["No market cause is established."],
  confidence: "limited"
};

describe("investigation schema repair", () => {
  it("makes one corrective attempt with validation details", async () => {
    const prompts: string[] = [];
    const result = await generateReportWithRetry("Investigate the evidence.", async (prompt) => {
      prompts.push(prompt);
      if (prompts.length === 1) throw new Error("executiveSummary missing");
      return report;
    }, () => true);
    expect(result).toEqual(report);
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain("executiveSummary missing");
    expect(prompts[1]).toContain("exact required report structure");
  });

  it("stops after the bounded retry and preserves non-schema failures", async () => {
    let attempts = 0;
    await expect(generateReportWithRetry("Investigate.", async () => {
      attempts += 1;
      throw new Error("still invalid");
    }, () => true)).rejects.toThrow("still invalid");
    expect(attempts).toBe(2);
    attempts = 0;
    await expect(generateReportWithRetry("Investigate.", async () => {
      attempts += 1;
      throw new Error("provider unavailable");
    }, () => false)).rejects.toThrow("provider unavailable");
    expect(attempts).toBe(1);
  });
});
