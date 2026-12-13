import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { severityColor } from "@/lib/format";

export function StatusBadge({ value, label, showIcon = true }: { value: string; label?: string; showIcon?: boolean }) {
  const normalized = value.toLowerCase();
  const Icon = normalized === "critical" || normalized === "high" || normalized === "failed" ? ShieldAlert : normalized === "moderate" || normalized === "limited" || normalized === "stale" ? AlertTriangle : normalized === "available" || normalized === "fresh" || normalized === "low" || normalized === "approved" || normalized === "completed" ? CheckCircle2 : Info;
  return <span className={`status ${severityColor(normalized)}`}>{showIcon && <Icon size={13} aria-hidden="true" />}{label ?? value.replaceAll("_", " ")}</span>;
}
