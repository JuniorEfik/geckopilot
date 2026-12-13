import Link from "next/link";
import { z } from "zod";
import { ArrowLeft, ArrowRight, CheckCircle2, CircleHelp, FileText } from "lucide-react";
import { formatDate, formatUsd } from "@/lib/format";
import { getInvestigation } from "@/modules/investigations/service";
import type { InvestigationReport } from "@/modules/investigations/types";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSessionUser } from "@/modules/wallets/auth";
import { StatusBadge } from "@/components/status-badge";
import { MarkdownContent } from "@/components/markdown-content";

export const dynamic = "force-dynamic";

export default async function InvestigationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const investigation = await getInvestigation(id);
  if (!investigation) notFound();
  const event = await db.query.riskEvents.findFirst({ where: eq(schema.riskEvents.id, investigation.eventId) });
  if (event?.measurements.policySource === "configured") {
    const [user, wallet] = await Promise.all([getSessionUser(), db.query.wallets.findFirst({ where: eq(schema.wallets.id, event.walletId) })]);
    if (!user || wallet?.ownerId !== user.id) notFound();
  }
  const report = investigation.findings as unknown as InvestigationReport | null;
  const summary = report?.executiveSummary ?? investigation.summary;
  const confidence = investigation.confidence ?? report?.confidence ?? "pending";
  return <main className="page-shell page-main page-main--narrow">
    <Link href="/agent" className="back-link"><ArrowLeft size={15} />Agent investigations</Link>
    <header className="report-header"><div className="report-header__top"><div><h1 className="page-title">Investigation report</h1><p className="metadata mt-3">Started {formatDate(investigation.startedAt)} <span className="mx-1">/</span> Completed {formatDate(investigation.completedAt)}</p></div><div className="report-header__badges"><StatusBadge value={confidence === "high" ? "low" : confidence} label={`${confidence} confidence`} /><StatusBadge value={investigation.mode ?? investigation.status} showIcon={false} /></div></div>{summary && <MarkdownContent className="report-lede" content={summary} />}<div className={`notice report-origin ${investigation.mode === "ai" ? "" : "notice--warning"}`}><FileText size={17} className="mt-0.5 shrink-0" /><p>{investigation.mode === "ai" ? "This report contains AI-generated interpretation. Observations link to retained evidence; explanations and recommendations are not independently verified facts." : "This is a deterministic evidence brief, not an AI-generated report. Interpretation is limited to the retained observations and configured rules."}</p></div></header>
    {investigation.error && <div className="notice notice--warning mb-6">The AI provider could not complete this report. The deterministic evidence brief is shown without representing it as an AI-generated report.</div>}
    {report ? <div className="content-grid"><div className="section-stack">
      <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Evidence-backed observations</h2><p className="section-description">Reported changes are separated from interpretation and linked to source records.</p></div></div><div className="panel-body"><ol className="observation-list">{report.observedChanges.map((change, index) => <li key={`${change.description}-${index}`}><MarkdownContent content={change.description} /><div className="evidence-refs" aria-label="Evidence references">{change.evidenceIds.map((evidenceId) => <a key={evidenceId} className="evidence-ref" href={`#evidence-${evidenceId}`}>Evidence {evidenceId}</a>)}</div></li>)}</ol></div></section>
      <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Risk assessment</h2><p className="section-description">Analytical interpretation of the observations, not a guarantee of outcome.</p></div></div><div className="panel-body"><MarkdownContent className="report-body" content={report.riskAssessment} /><h3 className="mt-6 text-sm font-semibold">Policy impact</h3><ul className="clean-list mt-3">{report.policyImpact.map((item) => <li key={item}><ArrowRight size={15} /><MarkdownContent content={item} /></li>)}</ul></div></section>
      <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Recommended response</h2><p className="section-description">Suggested review steps for the treasury operator.</p></div></div><div className="panel-body"><ul className="clean-list">{report.recommendedResponse.map((item) => <li key={item}><CheckCircle2 size={16} /><MarkdownContent content={item} /></li>)}</ul><p className="notice mt-5">Recommendations are informational. No financial transaction has been signed or submitted.</p></div></section>
    </div><aside className="section-stack">
      <section className="panel"><div className="panel-header"><h2 className="section-title">Affected assets</h2></div><div className="panel-body"><ul className="clean-list">{report.affectedAssets.map((item) => <li key={item} className="address">{item}</li>)}</ul></div></section>
      <section className="panel"><div className="panel-header"><h2 className="section-title">Confidence & limitations</h2><p className="section-description">Constraints that affect what this report can establish.</p></div><div className="panel-body"><ul className="clean-list">{report.limitations.map((item) => <li key={item}><CircleHelp size={15} /><MarkdownContent content={item} /></li>)}</ul>{report.unverifiedHypotheses.length > 0 && <div className="mt-6"><h3 className="text-sm font-semibold">Potential explanations</h3><p className="caption mt-1">Unverified hypotheses, not confirmed findings.</p><ul className="clean-list mt-3">{report.unverifiedHypotheses.map((item) => <li key={item}><CircleHelp size={15} /><MarkdownContent content={item} /></li>)}</ul></div>}</div></section>
      <section className="panel"><div className="panel-header"><h2 className="section-title">Traceable evidence ({investigation.evidence.length})</h2><p className="section-description">Provider records with source and retrieval timestamps.</p></div><div className="panel-body">{investigation.evidence.map((evidence) => <details key={evidence.id} id={`evidence-${evidence.id}`} className="evidence-record"><summary><strong>{evidence.provider}</strong><span className="block break-all text-[var(--text-muted)]">{evidence.endpoint}</span></summary><div className="evidence-record__meta"><span>ID: <span className="mono">{evidence.id}</span></span><span>Retrieved: {formatDate(evidence.retrievedAt)}</span><span>Source: {formatDate(evidence.sourceTimestamp)}</span></div><pre className="code-block">{JSON.stringify(evidence.observedData, null, 2)}</pre></details>)}</div></section>
      <section className="panel"><div className="panel-header"><h2 className="section-title">Tool runs ({investigation.toolRuns.length})</h2></div><div className="panel-body">{investigation.toolRuns.length ? <ul className="tool-run-list">{investigation.toolRuns.map((run) => <li key={run.id}><span className="mono">{run.toolName}</span><StatusBadge value={run.status} showIcon={false} /></li>)}</ul> : <p className="metadata">No AI tools ran. Deterministic baseline evidence is retained.</p>}</div></section>
    </aside></div> : <div className="empty-state"><h2>Structured report unavailable</h2><p>The investigation exists, but its structured findings are not available yet.</p></div>}
    {investigation.proposals.length > 0 && <section className="panel linked-proposal"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Linked action proposal</h2><p className="section-description">A proposal records intent only. It is not an executed transaction.</p></div></div><div className="panel-body">{investigation.proposals.map((proposal) => <div key={proposal.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><h3 className="text-base font-semibold">Reduce concentration: {String(proposal.proposalData.asset && (proposal.proposalData.asset as { symbol?: string }).symbol)}</h3><p className="metadata mt-2">Estimated reduction {formatUsd(String(proposal.proposalData.estimatedValueUsd))} <span className="mx-1">/</span> Status {proposal.approvalStatus} <span className="mx-1">/</span> No execution integration</p></div><Link href={`/proposals?wallet=${String(proposal.proposalData.walletAddress ?? "")}`} className="button button-secondary">Review proposal</Link></div>)}</div></section>}
  </main>;
}
