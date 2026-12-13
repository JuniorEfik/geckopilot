import Link from "next/link";
import { ChevronRight, FileSearch } from "lucide-react";
import { AgentAsk } from "@/components/agent-ask";
import { DashboardNav } from "@/components/dashboard-nav";
import { InvestigateButton } from "@/components/investigate-button";
import { TreasurySearch } from "@/components/treasury-search";
import { StatusBadge } from "@/components/status-badge";
import { MarkdownInline } from "@/components/markdown-content";
import { formatDate, shortenAddress } from "@/lib/format";
import { getWalletInvestigations } from "@/modules/investigations/service";
import { getTreasuryDashboard } from "@/modules/treasury/dashboard";
import { getWallet } from "@/modules/treasury/repository";
import { getSessionUser } from "@/modules/wallets/auth";

export const dynamic = "force-dynamic";

export default async function AgentPage({ searchParams }: { searchParams: Promise<{ wallet?: string }> }) {
  const { wallet: address } = await searchParams;
  if (!address) return <main className="page-shell page-main"><header className="page-header"><div><h1 className="page-title">Investigate a treasury</h1><p className="page-description">Choose a public treasury to review open findings and investigation records.</p></div></header><div className="max-w-2xl"><TreasurySearch large /></div></main>;
  const user = await getSessionUser();
  const dashboard = await getTreasuryDashboard(address, user?.id);
  if (!dashboard) return <main className="page-shell page-main"><div className="max-w-2xl"><TreasurySearch initialValue={address} large /><p className="notice mt-6">Analyze this treasury from the dashboard before opening investigations.</p></div></main>;
  const wallet = await getWallet(address);
  const investigations = wallet ? await getWalletInvestigations(wallet.id) : [];
  const allowedEventIds = new Set(dashboard.events.map((event) => event.id));
  const visibleInvestigations = dashboard.canEdit ? investigations : investigations.filter((item) => allowedEventIds.has(item.eventId));
  const openEvents = dashboard.events.filter((event) => event.status === "open");
  return <main className="page-shell page-main"><header className="page-header"><div><h1 className="page-title">Agent investigations</h1><p className="page-description">Evidence, limitations, and recommendations remain attached to every report for {shortenAddress(address, 6)}.</p></div></header><DashboardNav address={address} active="agent" />
    <div className="agent-grid"><AgentAsk walletAddress={address} />
      <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Open findings</h2><p className="section-description">Deterministic triggers available for evidence investigation.</p></div><span className="status status-neutral">{openEvents.length} open</span></div><div className="panel-body">{openEvents.length ? openEvents.slice(0, 8).map((event) => <article key={event.id} className="finding-compact"><div className="flex items-center justify-between gap-3"><StatusBadge value={event.severity} /><span className="caption">{formatDate(event.lastSeenAt)}</span></div><h3>{event.title}</h3><p>{event.description}</p><InvestigateButton walletAddress={address} ruleKey={event.measurements.ruleKey} subjectKey={event.measurements.subjectKey} /></article>) : <div className="empty-state"><h3>No open findings</h3><p>The current snapshot did not produce an open policy or data-quality event.</p></div>}</div></section>
    </div>
    <section className="panel mt-6 overflow-hidden">
      <div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Investigation reports</h2><p className="section-description">Persistent records with source evidence, confidence, and limitations.</p></div></div>
      <ul className="report-list">{visibleInvestigations.length ? visibleInvestigations.map((investigation) => <li key={investigation.id}><Link href={`/agent/${investigation.id}`}><FileSearch size={22} strokeWidth={1.6} /><div className="min-w-0"><h3>{investigation.summary ? <MarkdownInline content={investigation.summary} /> : "Investigation in progress"}</h3><p className="metadata mt-2">Started {formatDate(investigation.startedAt)} <span className="mx-1">/</span> Confidence {investigation.confidence ?? "pending"} <span className="mx-1">/</span> Mode {investigation.mode ?? investigation.status}</p></div><ChevronRight size={18} /></Link></li>) : <li className="p-6"><div className="empty-state"><h3>No investigations yet</h3><p>Select “Investigate evidence” on a current finding to create the first report.</p></div></li>}</ul>
    </section>
  </main>;
}
