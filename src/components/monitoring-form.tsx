"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Square } from "lucide-react";

export function MonitoringForm({ walletAddress, initialEnabled, initialInterval, canEdit }: { walletAddress: string; initialEnabled: boolean; initialInterval: number; canEdit: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [intervalMinutes, setIntervalMinutes] = useState(initialInterval || 60);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  async function save(nextEnabled = enabled) {
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const response = await fetch("/api/monitoring", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ walletAddress, enabled: nextEnabled, intervalMinutes }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Unable to update monitoring");
      setEnabled(data.monitoringEnabled);
      setMessage(data.monitoringEnabled ? "Monitoring enabled and the first run queued. Keep the worker process running." : "Scheduled monitoring disabled.");
      router.refresh();
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Unable to update monitoring");
    } finally {
      setBusy(false);
    }
  }
  return <div><div className="monitoring-controls"><label className="field" htmlFor="monitoring-interval"><span className="field-label">Refresh interval</span><select id="monitoring-interval" className="input" value={intervalMinutes} disabled={!canEdit || busy} onChange={(event) => setIntervalMinutes(Number(event.target.value))}><option value={15}>Every 15 minutes</option><option value={30}>Every 30 minutes</option><option value={60}>Every hour</option><option value={240}>Every 4 hours</option><option value={1440}>Daily</option></select><span className="field-help">Requests are cached and coalesced. Fifteen minutes is the minimum to protect provider rate limits.</span></label><div className="monitoring-actions"><button className="button button-secondary" disabled={!canEdit || busy} onClick={() => save(false)}><Square size={15} />Disable schedule</button><button className="button button-primary" disabled={!canEdit || busy} onClick={() => save(true)}><Play size={15} />{busy ? "Saving monitoring…" : "Enable and run now"}</button></div></div>{message && <p className={`notice mt-4 ${failed ? "notice--danger" : "notice--success"}`} role={failed ? "alert" : "status"}>{message}</p>}{!canEdit && <p className="notice notice--warning mt-4">Sign in with this exact treasury wallet to change monitoring.</p>}</div>;
}
