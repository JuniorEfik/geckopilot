import { z } from "zod";

export const investigationReportSchema = z.object({
  executiveSummary: z.string().min(10),
  affectedAssets: z.array(z.string()),
  observedChanges: z.array(z.object({ description: z.string(), evidenceIds: z.array(z.string().uuid()).min(1) })),
  riskAssessment: z.string(),
  policyImpact: z.array(z.string()),
  recommendedResponse: z.array(z.string()),
  unverifiedHypotheses: z.array(z.string()),
  limitations: z.array(z.string()),
  confidence: z.enum(["high", "moderate", "limited"])
});

export type InvestigationReport = z.infer<typeof investigationReportSchema>;
