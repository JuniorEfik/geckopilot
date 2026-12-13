import Link from "next/link";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { formatPercent, formatQuantity, formatUsd, shortenAddress } from "@/lib/format";
import type { TreasuryAssetView } from "@/modules/treasury/types";
import { StatusBadge } from "./status-badge";
import { TokenLogo } from "./token-logo";

export function AssetTable({ assets, walletAddress }: { assets: TreasuryAssetView[]; walletAddress: string }) {
  return (
    <><p className="table-mobile-note">Scroll the ledger horizontally to compare all figures.</p><div className="table-wrap" tabIndex={0} role="region" aria-label="Treasury asset ledger"><table className="data-table"><thead><tr><th>Asset</th><th>Quantity</th><th>Price</th><th>Value</th><th>Allocation</th><th>24h change</th><th>Price data</th></tr></thead><tbody>{assets.map((asset) => {
      const change = asset.change24h === null ? null : Number(asset.change24h);
      return <tr key={`${asset.mintAddress}-${asset.isNative}`}><td><Link href={`/asset/${asset.mintAddress}?wallet=${walletAddress}`} className="asset-link"><TokenLogo mintAddress={asset.mintAddress} symbol={asset.symbol} identified={asset.metadataStatus === "available"} /><span className="min-w-0"><span className="asset-name block max-w-[180px] truncate font-medium">{asset.name}</span><span className="metadata mt-1 block">{asset.symbol} <span className="mx-1">/</span> {shortenAddress(asset.mintAddress)}</span></span></Link></td><td className="numeric">{formatQuantity(asset.quantity)}</td><td className="numeric">{formatUsd(asset.priceUsd)}</td><td className="numeric font-medium">{formatUsd(asset.valueUsd)}</td><td className="numeric">{formatPercent(asset.allocationPercentage)}</td><td>{change === null ? <span className="muted">Unavailable</span> : <span className={`numeric inline-flex items-center gap-1 ${change < 0 ? "change-negative" : change > 0 ? "change-positive" : ""}`}>{change < 0 ? <ArrowDownRight size={14} /> : change > 0 ? <ArrowUpRight size={14} /> : <Minus size={14} />}{change < 0 ? "−" : change > 0 ? "+" : ""}{Math.abs(change).toFixed(2)}%</span>}</td><td><StatusBadge value={asset.priceStatus} showIcon={false} /></td></tr>;
    })}</tbody></table></div></>
  );
}
