import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db, schema } from "@/db";
import { DashboardNav } from "@/components/dashboard-nav";
import { ProposalApproval } from "@/components/proposal-approval";
import { TreasurySearch } from "@/components/treasury-search";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatPercent, formatQuantity, formatUsd, shortenAddress } from "@/lib/format";
import { getSessionUser } from "@/modules/wallets/auth";
import { getWallet } from "@/modules/treasury/repository";

export const dynamic = "force-dynamic";

export default async function ProposalsPage({ searchParams }: { searchParams: Promise<{ wallet?: string }> }) {
  const { wallet: address } = await searchParams;
  if (!address) return <main className="page-shell page-main"><header className="page-header"><div><h1 className="page-title">Choose a treasury for action proposals</h1><p className="page-description">Review deterministic sizing, allocation changes, and authorization requirements.</p></div></header><div className="max-w-2xl"><TreasurySearch large /></div></main>;
  const [user, wallet] = await Promise.all([getSessionUser(), getWallet(address)]);
  if (!wallet) return <main className="page-shell page-main"><div className="empty-state"><h1>No treasury analysis found</h1><p>Analyze this wallet and investigate a concentration finding before reviewing proposals.</p><div className="empty-state__action"><Link href="/treasury" className="button button-primary">Choose a treasury</Link></div></div></main>;
  const canEdit = user?.id === wallet.ownerId;
  const proposals = await db.select().from(schema.actionProposals).where(eq(schema.actionProposals.walletId, wallet.id)).orderBy(desc(schema.actionProposals.createdAt)).limit(50);
  const visible = canEdit ? proposals : proposals.filter((proposal) => proposal.proposalData.policySource === "default");
  return <main className="page-shell page-main page-main--narrow"><header className="page-header"><div><h1 className="page-title">Action proposals</h1><p className="page-description">Deterministic sizing and explicit assumptions for {shortenAddress(address, 6)}. Proposals have no automatic execution.</p></div></header><DashboardNav address={address} active="proposals" />
    {visible.length ? <div className="section-stack">{visible.map((proposal) => {
      const data = proposal.proposalData as typeof proposal.proposalData & { asset?: { symbol?: string; mintAddress?: string }; proposedQuantity?: string; estimatedValueUsd?: string; currentExposurePercent?: string; targetExposurePercent?: string; currentValueUsd?: string; targetValueUsd?: string; priceUsd?: string; assumptions?: string[]; priceTimestamp?: string; liquidity?: { status?: string; message?: string } };
      return <article key={proposal.id} className="panel proposal-card"><div className="panel-header proposal-card__status"><div><h2 className="section-title">Reduce {data.asset?.symbol ?? "asset"} concentration</h2><p className="metadata mt-2">{proposal.actionType.replaceAll("_", " ")} <span className="mx-1">/</span> Created {formatDate(proposal.createdAt)}</p></div><StatusBadge value={proposal.approvalStatus} label={`${proposal.approvalStatus}; not executed`} /></div><div className="panel-body"><div className="notice mb-6">This is a proposed allocation change. No transaction has been prepared, signed, or submitted.</div><div className="proposal-metrics"><div className="proposal-metric"><span>Proposed reduction</span><strong>{formatQuantity(data.proposedQuantity)} {data.asset?.symbol}</strong></div><div className="proposal-metric"><span>Estimated value</span><strong>{formatUsd(data.estimatedValueUsd)}</strong></div><div className="proposal-metric"><span>Observed asset price</span><strong>{formatUsd(data.priceUsd)}</strong></div></div><div className="allocation-comparison"><div className="allocation-node"><span>Current allocation</span><strong>{formatPercent(data.currentExposurePercent)}</strong><p>Estimated position {formatUsd(data.currentValueUsd)}</p></div><ArrowRight className="allocation-arrow" size={26} /><div className="allocation-node"><span>Target allocation</span><strong>{formatPercent(data.targetExposurePercent)}</strong><p>Estimated position {formatUsd(data.targetValueUsd)}</p></div></div><div className="proposal-details"><div className="proposal-details__box"><h3>Liquidity and pricing assumptions</h3><dl className="definition-list"><div className="definition-row"><dt>Price observed</dt><dd>{formatDate(data.priceTimestamp)}</dd></div><div className="definition-row"><dt>Liquidity review</dt><dd><StatusBadge value={data.liquidity?.status ?? "unavailable"} showIcon={false} /></dd></div><div className="definition-row"><dt>Slippage estimate</dt><dd>Not included</dd></div></dl><p className="metadata mt-4">{data.liquidity?.message ?? "No executable quote or liquidity estimate is attached."}</p></div><div className="proposal-details__box"><h3>Calculation assumptions</h3><ul className="clean-list mt-3">{data.assumptions?.map((item) => <li key={item}><ArrowRight size={14} /><span>{item}</span></li>)}</ul></div></div><div className="authorization-box"><p>Authorization requires the treasury wallet owner. Approval records intent only and does not execute a swap.</p><ProposalApproval proposalId={proposal.id} status={proposal.approvalStatus} canEdit={canEdit} /></div></div></article>;
    })}</div> : <div className="empty-state"><h2>No action proposals yet</h2><p>When an investigation confirms a single-token concentration breach, GeckoPilot calculates a policy-sized reduction and links it to the source evidence. No quote or transaction is fabricated.</p></div>}
  </main>;
}
