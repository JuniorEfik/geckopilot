"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ScanSearch } from "lucide-react";

export function InvestigateButton({ walletAddress, ruleKey, subjectKey }: { walletAddress: string; ruleKey: string; subjectKey: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function investigate() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/investigations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ walletAddress, ruleKey, subjectKey }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Investigation failed");
      router.push(`/agent/${data.investigation.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Investigation failed");
      setBusy(false);
    }
  }
  return <div className="flex flex-wrap items-center gap-3"><button className="button button-secondary button--small" onClick={investigate} disabled={busy}><ScanSearch size={15} />{busy ? "Investigating…" : "Investigate evidence"}</button>{error && <span className="field-error" role="alert">{error}</span>}</div>;
}
