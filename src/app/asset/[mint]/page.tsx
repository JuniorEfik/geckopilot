import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { DashboardNav } from "@/components/dashboard-nav";
import { PriceChart } from "@/components/price-chart";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { TokenLogo } from "@/components/token-logo";
import { formatDate, formatPercent, formatQuantity, formatUsd, shortenAddress } from "@/lib/format";
import { getAssetIntelligence } from "@/modules/assets/service";
import { solanaAddressSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function AssetPage({ params, searchParams }: { params: Promise<{ mint: string }>; searchParams: Promise<{ wallet?: string }> }) {
  const { mint } = await params;
  const { wallet } = await searchParams;
  if (!wallet) return <main className="page-shell page-main"><div className="empty-state"><h1>Treasury wallet required</h1><p>Return to treasury discovery and analyze a public wallet before opening asset intelligence.</p><div className="empty-state__action"><Link className="button button-primary" href="/treasury">Choose a treasury</Link></div></div></main>;
  const parsedMint = solanaAddressSchema.safeParse(mint);
  const parsedWallet = solanaAddressSchema.safeParse(wallet);
  if (!parsedMint.success || !parsedWallet.success) notFound();
  const data = await getAssetIntelligence(parsedMint.data, parsedWallet.data);
  const { asset, history, historicalRisk, liquidity } = data;
  return <main className="page-shell page-main">
    <Link href={`/treasury/${wallet}`} className="back-link"><ArrowLeft size={15} />Back to treasury</Link>
    <header className="page-header"><div className="asset-identity"><TokenLogo mintAddress={asset.mintAddress} symbol={asset.symbol} size={48} identified={asset.metadataStatus === "available"} /><div><h1 className="page-title">{asset.name}</h1><p className="metadata mt-2">{asset.symbol} <span className="mx-1">/</span> Mint {shortenAddress(asset.mintAddress, 8)}</p></div></div><a href={`https://explorer.solana.com/address/${asset.mintAddress}`} target="_blank" rel="noreferrer" className="button button-secondary">View on Solana Explorer <ExternalLink size={15} /></a></header>
    <DashboardNav address={wallet} active="treasury" />
    <section className="metric-strip asset-metrics" aria-label="Asset valuation and risk">
      <StatCard label="Market price" value={formatUsd(asset.priceUsd)} detail={asset.change24h === null ? "24h change unavailable" : `${formatPercent(asset.change24h, 2)} over 24 hours`} />
      <StatCard label="Treasury position" value={formatUsd(asset.valueUsd)} detail={`${formatQuantity(asset.quantity)} ${asset.symbol}`} />
      <StatCard label="Priced allocation" value={formatPercent(asset.allocationPercentage)} detail="Share of priced treasury value" />
      <StatCard label="Observed drawdown" value={formatPercent(historicalRisk?.drawdownPercent)} detail="Peak to latest retrieved observation" />
      <StatCard label="Annualized volatility" value={formatPercent(historicalRisk?.annualizedVolatilityPercent)} detail="Daily log returns, annualized" />
    </section>
    <div className="content-grid">
      <div className="section-stack">
        <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">30-day price history</h2><p className="section-description">CoinGecko market observations with retrieval provenance.</p></div><StatusBadge value={history?.freshness ?? "unavailable"} /></div><div className="panel-body">{history ? <PriceChart points={history.prices} /> : <div className="empty-state"><h3>No price history available</h3><p>CoinGecko did not return historical observations for this asset.</p></div>}<p className="chart-methodology">{historicalRisk?.methodology ?? "Historical risk methodology is unavailable."} Retrieved {formatDate(history?.retrievedAt)}.</p></div></section>
        <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Market information</h2><p className="section-description">Identity, valuation, and treasury exposure for this mint.</p></div></div><div className="panel-body"><dl className="definition-list"><div className="definition-row"><dt>CoinGecko identity</dt><dd>{asset.coingeckoId ?? "Unresolved"}</dd></div><div className="definition-row"><dt>Asset category</dt><dd>{asset.category ?? "Uncategorized"}</dd></div><div className="definition-row"><dt>24h price change</dt><dd className="numeric">{asset.change24h === null ? "Unavailable" : formatPercent(asset.change24h, 2)}</dd></div><div className="definition-row"><dt>Price source time</dt><dd>{formatDate(asset.priceSourceTimestamp)}</dd></div><div className="definition-row"><dt>Mint address</dt><dd className="address">{asset.mintAddress}</dd></div></dl></div></section>
      </div>
      <div className="section-stack">
        <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Onchain liquidity</h2><p className="section-description">Returned pool reserves, not guaranteed exit liquidity.</p></div></div><div className="panel-body"><div className="pool-total">{formatUsd(liquidity.aggregateReserveUsd)}</div><p className="metadata mt-2">Aggregate reserves across returned pools</p>{liquidity.pools.length ? <ul className="pool-list">{liquidity.pools.slice(0, 5).map((pool) => <li key={pool.address}><div className="pool-list__row"><span>{pool.name}</span><span className="numeric">{formatUsd(pool.reserveUsd, true)}</span></div><div className="pool-list__row"><span>24h volume</span><span className="numeric">{formatUsd(pool.volume24hUsd, true)}</span></div></li>)}</ul> : <div className="notice notice--warning mt-5">{liquidity.message ?? "Pool information is unavailable."}</div>}</div></section>
        <section className="panel evidence-section"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Evidence provenance</h2><p className="section-description">Source and retrieval times for this asset review.</p></div></div><div className="panel-body"><dl className="definition-list"><div className="definition-row"><dt>Price source time</dt><dd>{formatDate(asset.priceSourceTimestamp)}</dd></div><div className="definition-row"><dt>Treasury snapshot</dt><dd>{formatDate(data.snapshot.capturedAt)}</dd></div><div className="definition-row"><dt>History retrieved</dt><dd>{formatDate(history?.retrievedAt)}</dd></div><div className="definition-row"><dt>Pool endpoint</dt><dd className="address">{liquidity.endpoint ?? "Unavailable"}</dd></div></dl></div></section>
      </div>
    </div>
  </main>;
}
