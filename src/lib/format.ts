export function formatUsd(value: string | number | null | undefined, compact = false): string {
  if (value === null || value === undefined) return "Unavailable";
  const numeric = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numeric)) return "Unavailable";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 2 : numeric < 1 ? 4 : 2
  }).format(numeric);
}

export function formatPercent(value: string | number | null | undefined, digits = 1): string {
  if (value === null || value === undefined) return "Unavailable";
  const numeric = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numeric)) return "Unavailable";
  return `${numeric.toFixed(digits)}%`;
}

export function formatQuantity(value: string | null | undefined): string {
  if (!value) return "Unavailable";
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "Unavailable";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: numeric < 1 ? 6 : 3 }).format(numeric);
}

export function shortenAddress(address: string, characters = 4): string {
  return `${address.slice(0, characters)}…${address.slice(-characters)}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function severityColor(value: string): string {
  if (["critical", "high", "unavailable", "rejected", "failed"].includes(value)) return "status-danger";
  if (["moderate", "limited", "stale", "pending"].includes(value)) return "status-warning";
  if (["low", "available", "fresh", "approved", "completed"].includes(value)) return "status-success";
  return "status-neutral";
}
