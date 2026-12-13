"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, ShieldCheck } from "lucide-react";
import { POLICY_FIELDS, type PolicyConfig } from "@/modules/policies/types";
import type { TreasurySnapshotView } from "@/modules/treasury/types";
import type { RiskViolation } from "@/modules/risk/types";
import { formatPercent, formatUsd, shortenAddress } from "@/lib/format";
import { StatusBadge } from "./status-badge";

type PolicyKey = keyof PolicyConfig;
type PolicyDraft = Record<PolicyKey, string>;
type PolicyErrors = Partial<Record<PolicyKey, string>>;

const ruleKeys: Record<PolicyKey, string> = { maxTokenAllocation: "max_token_allocation", maxCategoryAllocation: "max_category_allocation", minStablecoinAllocation: "min_stablecoin_allocation", minPoolLiquidityUsd: "min_pool_liquidity", maxDrawdown: "max_drawdown", maxAnnualizedVolatility: "max_volatility", minLiquidityCoverage: "min_liquidity_coverage", priceDrop24h: "price_drop_24h", volumeChange24h: "volume_change_24h", staleAfterMinutes: "market_data_quality" };
const consequences: Record<PolicyKey, string> = { maxTokenAllocation: "Opens a concentration finding and enables an evidence investigation.", maxCategoryAllocation: "Opens a category-concentration finding for the affected asset group.", minStablecoinAllocation: "Opens a treasury stablecoin-allocation finding.", minPoolLiquidityUsd: "Flags liquidity deterioration when verified pool evidence is available.", maxDrawdown: "Flags an observed historical drawdown breach for the affected asset.", maxAnnualizedVolatility: "Flags annualized volatility above the configured market-risk ceiling.", minLiquidityCoverage: "Flags liquidity exit risk using observed reserves divided by position value.", priceDrop24h: "Opens a price-movement finding when the decline exceeds this magnitude.", volumeChange24h: "Opens an abnormal-volume finding when supporting volume evidence exists.", staleAfterMinutes: "Marks old observations stale and opens a data-quality finding." };

function createDraft(config: PolicyConfig) {
  return Object.fromEntries(POLICY_FIELDS.map((field) => [field.key, String(config[field.key])])) as PolicyDraft;
}

function subjectLabel(subject: string) {
  return subject.length > 24 ? shortenAddress(subject, 6) : subject;
}

function readingFor(key: PolicyKey, snapshot: TreasurySnapshotView, violations: RiskViolation[]) {
  const matches = violations.filter((violation) => violation.ruleKey === ruleKeys[key]);
  const formattedMatches = matches.map((violation) => {
    const value = violation.unit === "percent" ? formatPercent(violation.measuredValue, 2) : violation.unit === "usd" ? formatUsd(violation.measuredValue) : violation.unit === "ratio" ? `${Number(violation.measuredValue).toFixed(2)}×` : violation.measuredValue;
    return `${value} (${subjectLabel(violation.subjectKey)})`;
  });
  if (key === "maxTokenAllocation") {
    const values = snapshot.assets.map((asset) => Number(asset.allocationPercentage)).filter(Number.isFinite);
    return { text: values.length ? `${formatPercent(Math.max(...values), 2)} largest token allocation` : "No priced token allocation", breached: matches.length > 0 };
  }
  if (key === "maxCategoryAllocation") {
    const categories = new Map<string, number>();
    snapshot.assets.forEach((asset) => { if (asset.allocationPercentage !== null) categories.set(asset.category ?? "Uncategorized", (categories.get(asset.category ?? "Uncategorized") ?? 0) + Number(asset.allocationPercentage)); });
    const values = [...categories.values()];
    return { text: values.length ? `${formatPercent(Math.max(...values), 2)} largest category allocation` : "No priced category allocation", breached: matches.length > 0 };
  }
  if (key === "minStablecoinAllocation") return { text: `${formatPercent(snapshot.stablecoinExposure, 2)} current stablecoin exposure`, breached: matches.length > 0 };
  if (key === "priceDrop24h") {
    const changes = snapshot.assets.map((asset) => Number(asset.change24h)).filter(Number.isFinite);
    return { text: changes.length ? `${formatPercent(Math.min(...changes), 2)} lowest 24h change` : "No 24h price observations", breached: matches.length > 0 };
  }
  if (key === "staleAfterMinutes") {
    const affected = matches[0]?.measuredValue ?? "0";
    return { text: `${affected} assets missing or stale in the current evaluation`, breached: matches.length > 0 };
  }
  if (matches.length) return { text: formattedMatches.join(", "), breached: true };
  return { text: "Not measured in the current snapshot", breached: null };
}

export function PolicyForm({ walletAddress, initialConfig, initialVersion, canEdit, snapshot, violations }: { walletAddress: string; initialConfig: PolicyConfig; initialVersion: number | null; canEdit: boolean; snapshot: TreasurySnapshotView; violations: RiskViolation[] }) {
  const [draft, setDraft] = useState<PolicyDraft>(() => createDraft(initialConfig));
  const [errors, setErrors] = useState<PolicyErrors>({});
  const [version, setVersion] = useState(initialVersion);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const router = useRouter();

  function validateField(key: PolicyKey) {
    const field = POLICY_FIELDS.find((item) => item.key === key)!;
    const value = Number(draft[key]);
    if (!draft[key].trim() || !Number.isFinite(value)) return "Enter a numeric threshold.";
    if (value < field.min || value > field.max) return `Enter a value from ${field.min} to ${field.max}.`;
    return "";
  }

  function blurField(key: PolicyKey) {
    setErrors((current) => ({ ...current, [key]: validateField(key) }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const nextErrors = Object.fromEntries(POLICY_FIELDS.map((field) => [field.key, validateField(field.key)]).filter(([, error]) => error)) as PolicyErrors;
    setErrors(nextErrors);
    setMessage("");
    setSaved(false);
    if (Object.keys(nextErrors).length) {
      setMessage("Correct the highlighted thresholds before saving.");
      return;
    }
    setBusy(true);
    const config = Object.fromEntries(POLICY_FIELDS.map((field) => [field.key, Number(draft[field.key])])) as unknown as PolicyConfig;
    try {
      const response = await fetch("/api/policies", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ walletAddress, config }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Unable to save policy");
      setVersion(data.policy.version);
      setSaved(true);
      setMessage(`Saved as policy version ${data.policy.version}. Future evaluations use this version.`);
      router.refresh();
    } catch (error) {
      setSaved(false);
      setMessage(error instanceof Error ? error.message : "Unable to save policy");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save} noValidate><div className="panel policy-toolbar"><div className="flex items-start gap-3"><ShieldCheck size={19} className="mt-1 shrink-0 text-[var(--accent)]" /><div><h2>{version ? `Configured policy version ${version}` : "Illustrative default policy"}</h2><p>{canEdit ? "Saving creates an append-only version. Existing thresholds are never silently edited." : "Sign in with this exact treasury wallet to save changes and enable monitoring."}</p></div></div><button className="button button-primary shrink-0" type="submit" disabled={!canEdit || busy}><Save size={15} />{busy ? "Saving version…" : "Save new version"}</button></div>
    {message && <p className={`notice mb-6 ${saved ? "notice--success" : "notice--danger"}`} role={saved ? "status" : "alert"}>{message}</p>}
    <div className="panel policy-list">{POLICY_FIELDS.map((field) => {
      const reading = readingFor(field.key, snapshot, violations);
      const errorId = `${field.key}-error`;
      return <section key={field.key} className="policy-field"><div><label className="policy-field__label" htmlFor={field.key}>{field.label}</label><p className="policy-field__description">{field.description}</p></div><div className="policy-input"><input id={field.key} className="input numeric" type="number" inputMode="decimal" min={field.min} max={field.max} step={field.step} value={draft[field.key]} disabled={!canEdit || busy} aria-invalid={Boolean(errors[field.key])} aria-describedby={errors[field.key] ? errorId : `${field.key}-reading`} onBlur={() => blurField(field.key)} onChange={(event) => { setDraft((current) => ({ ...current, [field.key]: event.target.value })); setErrors((current) => ({ ...current, [field.key]: undefined })); }} /><span className="policy-input__suffix">{field.suffix.trim()}</span></div><div className="policy-reading" id={`${field.key}-reading`}><span>Current reading</span><strong>{reading.text}</strong>{reading.breached === null ? <StatusBadge value="unavailable" label="Not measured" showIcon={false} /> : reading.breached ? <StatusBadge value="critical" label="Breached" /> : <StatusBadge value="low" label="Within current policy" />}</div><p className="policy-consequence">On breach: {consequences[field.key]}</p>{errors[field.key] && <p className="field-error" id={errorId} role="alert">{errors[field.key]}</p>}</section>;
    })}</div>
  </form>;
}
