import type { PolicyConfig } from "@/modules/policies/types";

export type Severity = "low" | "moderate" | "high" | "critical";

export interface RiskViolation {
  ruleKey: string;
  eventType: string;
  subjectKey: string;
  assetMint: string | null;
  severity: Severity;
  title: string;
  description: string;
  measuredValue: string;
  threshold: string;
  unit: "percent" | "usd" | "ratio" | "minutes" | "status";
  policySource: "default" | "configured";
  policyVersion: number | null;
  evidence: Record<string, unknown>;
}

export interface RiskDimension {
  key: "market" | "liquidity" | "concentration" | "data_reliability" | "policy";
  classification: Severity;
  reasons: string[];
}

export interface RiskAssessment {
  classification: Severity;
  dimensions: RiskDimension[];
  violations: RiskViolation[];
  pricedCoverage: string;
  evaluatedAt: string;
  policy: PolicyConfig;
  policySource: "default" | "configured";
  policyVersion: number | null;
}

export interface HistoricalRisk {
  drawdownPercent: string | null;
  annualizedVolatilityPercent: string | null;
  observations: number;
  methodology: string;
}

export interface VolumeChange {
  changePercent: string | null;
  latestVolumeUsd: string | null;
  previousVolumeUsd: string | null;
  methodology: string;
}
