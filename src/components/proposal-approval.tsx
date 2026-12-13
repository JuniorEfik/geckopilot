"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";

export function ProposalApproval({ proposalId, status, canEdit }: { proposalId: string; status: string; canEdit: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [pendingDecision, setPendingDecision] = useState<"approved" | "rejected" | null>(null);
  const router = useRouter();

  async function decide() {
    if (!pendingDecision) return;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const response = await fetch("/api/proposals", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proposalId, status: pendingDecision }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Unable to update proposal");
      setMessage(data.message);
      setPendingDecision(null);
      router.refresh();
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Unable to update proposal");
    } finally {
      setBusy(false);
    }
  }

  if (!canEdit) return <p className="metadata">Sign in with the treasury wallet to record an approval decision.</p>;
  return <div>{pendingDecision ? <div className="confirmation"><p>{pendingDecision === "approved" ? "Record approval for this proposal?" : "Record rejection of this proposal?"} This changes the proposal status only. It does not sign or execute a transaction.</p><div className="approval-actions"><button className={`button ${pendingDecision === "approved" ? "button-primary" : "button-danger"}`} disabled={busy} onClick={decide}>{pendingDecision === "approved" ? <Check size={15} /> : <X size={15} />}{busy ? "Recording decision…" : `Confirm ${pendingDecision === "approved" ? "approval" : "rejection"}`}</button><button className="button button-secondary" disabled={busy} onClick={() => setPendingDecision(null)}>Cancel</button></div></div> : <div className="approval-actions"><button className="button button-secondary" disabled={busy || status === "approved"} onClick={() => { setMessage(""); setPendingDecision("approved"); }}><Check size={15} />Approve intent</button><button className="button button-danger" disabled={busy || status === "rejected"} onClick={() => { setMessage(""); setPendingDecision("rejected"); }}><X size={15} />Reject proposal</button></div>}{message && <p className={`notice mt-3 ${failed ? "notice--danger" : "notice--success"}`} role={failed ? "alert" : "status"}>{message}</p>}</div>;
}
