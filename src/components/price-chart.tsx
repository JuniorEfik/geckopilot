"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatUsd } from "@/lib/format";

export function PriceChart({ points }: { points: Array<[number, number]> }) {
  const data = points.map(([timestamp, price]) => ({ timestamp, price }));
  if (data.length < 2) return <div className="empty-state"><h3>Insufficient price history</h3><p>At least two historical observations are required to draw a meaningful trend.</p></div>;
  return <div className="price-chart" role="img" aria-label={`CoinGecko price history with ${data.length} observations`}><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}><CartesianGrid stroke="var(--line)" strokeDasharray="2 6" vertical={false} /><XAxis dataKey="timestamp" tickFormatter={(value) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(value)} tick={{ fill: "var(--text-muted)", fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={45} /><YAxis dataKey="price" domain={["auto", "auto"]} tickFormatter={(value) => formatUsd(value, true)} tick={{ fill: "var(--text-muted)", fontSize: 12 }} axisLine={false} tickLine={false} width={70} /><Tooltip labelFormatter={(value) => new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(Number(value))} formatter={(value) => [formatUsd(Number(value)), "Price"]} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 4, color: "var(--text)", fontSize: 13 }} /><Line type="monotone" dataKey="price" stroke="var(--accent)" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "var(--accent)", stroke: "var(--surface)" }} /></LineChart></ResponsiveContainer></div>;
}
