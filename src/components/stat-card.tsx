import type { ReactNode } from "react";

export function StatCard({ label, value, detail, hero = false }: { label: string; value: ReactNode; detail: ReactNode; hero?: boolean }) {
  return <div className={`metric ${hero ? "metric--hero" : ""}`}><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></div>;
}
