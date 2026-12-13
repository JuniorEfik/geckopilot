"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatUsd } from "@/lib/format";
import type { TreasuryAssetView } from "@/modules/treasury/types";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)", "var(--chart-7)", "var(--chart-8)"];

export function AllocationChart({ assets }: { assets: TreasuryAssetView[] }) {
  const priced = assets.filter((asset) => Number(asset.valueUsd) > 0 && Number(asset.allocationPercentage) >= 0);
  const top = priced.slice(0, 7);
  const remainder = priced.slice(7).reduce((sum, asset) => sum + Number(asset.allocationPercentage), 0);
  const data = top.map((asset) => ({ name: asset.symbol, value: Number(asset.allocationPercentage), usd: asset.valueUsd }));
  if (remainder > 0) data.push({ name: "Other", value: remainder, usd: null });
  if (!data.length) return <div className="empty-state"><h3>No priced allocation</h3><p>Unresolved assets remain listed in the treasury asset table.</p></div>;
  return (
    <div className="chart-layout">
      <div className="chart-frame" role="img" aria-label={`Allocation chart covering ${data.length} priced asset groups`}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={60} outerRadius={86} paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>{data.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip formatter={(value) => [`${Number(value).toFixed(2)}%`, "Allocation"]} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 4, color: "var(--text)", fontSize: 13 }} /></PieChart>
        </ResponsiveContainer>
        <div className="chart-center"><div><strong>{data.length}</strong><span>priced {data.length === 1 ? "asset" : "assets"}</span></div></div>
      </div>
      <ul className="chart-legend">{data.map((entry, index) => <li key={entry.name}><div className="chart-legend__asset"><span className="chart-legend__swatch" style={{ background: COLORS[index % COLORS.length] }} /><span className="truncate">{entry.name}</span></div><div className="chart-legend__value numeric"><div>{entry.value.toFixed(1)}%</div><div className="caption">{formatUsd(entry.usd, true)}</div></div></li>)}</ul>
    </div>
  );
}
