import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AnalyzeWallet } from "@/components/analyze-wallet";
import { StatCard } from "@/components/stat-card";
import { AllocationChart } from "@/components/allocation-chart";
import { RiskOverview } from "@/components/risk-overview";
import { AssetTable } from "@/components/asset-table";
import { DashboardNav } from "@/components/dashboard-nav";
import { RefreshAnalysis } from "@/components/refresh-analysis";
import { TreasurySearch } from "@/components/treasury-search";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatPercent, formatQuantity, formatUsd, shortenAddress } from "@/lib/format";
import { getTreasuryDashboard } from "@/modules/treasury/dashboard";
import { getSessionUser } from "@/modules/wallets/auth";
import { solanaAddressSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function TreasuryPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const parsedAddress = solanaAddressSchema.safeParse(address);
  if (!parsedAddress.success) notFound();
  const user = await getSessionUser();
  const dashboard = await getTreasuryDashboard(address, user?.id);
  if (!dashboard) return <AnalyzeWallet address={parsedAddress.data} />;
  const { snapshot, assessment, wallet } = dashboard;
  return (
    <main className="page-shell page-main">
      <header className="page-header">
        <div className="page-header__copy"><h1 className="page-title">Solana treasury</h1><p className="address mt-2">{shortenAddress(address, 8)}</p><p className="metadata mt-2">Snapshot {formatDate(snapshot.capturedAt)} <span className="mx-1">/</span> Solana slot {snapshot.rpcSlot ?? "unavailable"}</p></div>
        <div className="grid gap-3 lg:justify-items-end"><RefreshAnalysis address={address} /><div className="w-full lg:w-[520px]"><TreasurySearch /></div></div>
      </header>
      <DashboardNav address={address} active="treasury" />
      <section className="metric-strip treasury-metrics" aria-label="Treasury summary">
        <StatCard hero label="Priced treasury value" value={formatUsd(snapshot.totalValueUsd)} detail={<><span>{snapshot.pricedAssetCount} of {snapshot.assetCount} held assets priced</span><span className="treasury-health">Treasury health <StatusBadge value={assessment.classification} label={`${assessment.classification} risk`} /></span></>} />
        <StatCard label="SOL balance" value={`${formatQuantity(snapshot.solBalance)} SOL`} detail="Native balance from Solana RPC" />
        <StatCard label="Stablecoin exposure" value={formatPercent(snapshot.stablecoinExposure)} detail="Share of priced treasury value" />
        <StatCard label="Market-data coverage" value={formatPercent(assessment.pricedCoverage)} detail={`${snapshot.dataQualityStatus} coverage; missing is never zero`} />
      </section>
      <div className="content-grid">
        <div className="section-stack">
          <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Asset allocation</h2><p className="section-description">Priced exposure in USD, based on the latest CoinGecko observations.</p></div></div><div className="panel-body"><AllocationChart assets={snapshot.assets} /></div></section>
          <section className="panel overflow-hidden"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Treasury assets</h2><p className="section-description">{snapshot.assetCount} positions after mint aggregation.</p></div></div><AssetTable assets={snapshot.assets} walletAddress={address} /></section>
          <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Recent monitoring activity</h2><p className="section-description">Latest persisted risk events for this treasury.</p></div><Link href={`/agent?wallet=${address}`} className="text-link inline-flex items-center gap-1 text-sm">Investigations <ArrowRight size={14} /></Link></div><div className="panel-body">{dashboard.events.length ? <ul className="activity-list">{dashboard.events.slice(0, 5).map((event) => <li key={event.id}><StatusBadge value={event.severity} /><div><h3>{event.title}</h3><p className="metadata mt-1">Status: {event.status}</p></div><time dateTime={new Date(event.lastSeenAt).toISOString()}>{formatDate(event.lastSeenAt)}</time></li>)}</ul> : <div className="empty-state"><h3>No monitoring events recorded</h3><p>Run a refreshed analysis or enable monitoring after signing in with this treasury wallet.</p></div>}</div></section>
        </div>
        <RiskOverview assessment={assessment} walletAddress={address} />
      </div>
      <div className="sync-bar"><span>{dashboard.canEdit ? (wallet.monitoringEnabled ? `Autonomous monitoring every ${wallet.monitoringIntervalMinutes} minutes.` : "Monitoring is configured but currently disabled.") : "Read-only analysis with illustrative policy defaults. Sign in to save policies and enable monitoring."}</span><span>Last successful sync: {formatDate(wallet.lastSyncAt)}</span></div>
    </main>
  );
}
