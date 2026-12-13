import { Info } from "lucide-react";
import type { RiskAssessment } from "@/modules/risk/types";
import { InvestigateButton } from "./investigate-button";
import { StatusBadge } from "./status-badge";

export function RiskOverview({ assessment, walletAddress }: { assessment: RiskAssessment; walletAddress: string }) {
  return (
    <section className="panel">
      <div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Treasury health</h2><p className="section-description">Deterministic risk dimensions and policy findings.</p></div><StatusBadge value={assessment.classification} label={`${assessment.classification} risk`} /></div>
      <div className="panel-body">
        <div className="risk-dimensions">{assessment.dimensions.map((dimension) => <div key={dimension.key} className="risk-dimension"><span className="risk-dimension__name">{dimension.key.replaceAll("_", " ")}</span><StatusBadge value={dimension.classification} /></div>)}</div>
        <div className="notice mb-6"><Info size={17} className="mt-0.5 shrink-0" /><p>Classifications explain rule breaches, not probabilities of loss. Liquidity rules require verified pool evidence.</p></div>
        <div className="mb-4 flex items-center justify-between gap-4"><h3 className="text-sm font-semibold">Policy and data findings</h3><span className="caption">{assessment.policySource === "default" ? "Illustrative defaults" : `Policy v${assessment.policyVersion}`}</span></div>
        {!assessment.violations.length ? <div className="notice notice--success">No violation detected by the evaluated rules.</div> : <div className="finding-list">{assessment.violations.map((violation) => <article key={`${violation.ruleKey}-${violation.subjectKey}`} className="finding-item"><div className="finding-item__header"><h3>{violation.title}</h3><StatusBadge value={violation.severity} /></div><p>{violation.description}</p><InvestigateButton walletAddress={walletAddress} ruleKey={violation.ruleKey} subjectKey={violation.subjectKey} /></article>)}</div>}
      </div>
    </section>
  );
}
