"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

export function RefreshAnalysis({ address }: { address: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  async function refresh() {
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const response = await fetch("/api/treasury/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Refresh failed");
      setMessage("Evidence refreshed.");
      router.refresh();
    } catch (caught) {
      setFailed(true);
      setMessage(caught instanceof Error ? caught.message : "Refresh failed");
    } finally {
      setBusy(false);
    }
  }
  return <div className="flex flex-wrap items-center justify-end gap-3"><span className={failed ? "field-error" : "metadata"} role="status">{message}</span><button className="button button-secondary" onClick={refresh} disabled={busy}><RefreshCw size={15} className={busy ? "animate-spin" : ""} />{busy ? "Refreshing…" : "Refresh evidence"}</button></div>;
}
