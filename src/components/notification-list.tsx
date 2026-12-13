"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";

interface NotificationItem { id: string; kind: string; message: string; readAt: string | Date | null; createdAt: string | Date }

export function NotificationList({ walletAddress, notifications, canEdit }: { walletAddress: string; notifications: NotificationItem[]; canEdit: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const unread = notifications.filter((item) => !item.readAt);
  async function markAllRead() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ walletAddress, notificationIds: unread.map((item) => item.id) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Unable to update notifications");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update notifications");
    } finally {
      setBusy(false);
    }
  }
  if (!canEdit) return <p className="notice">Sign in with this treasury wallet to view its private event and investigation notifications.</p>;
  return <div><div className="notification-toolbar"><p className="metadata">{unread.length} unread across risk, recovery, and investigation updates</p>{unread.length > 0 && <button className="button button-secondary" disabled={busy} onClick={markAllRead}><CheckCheck size={15} />{busy ? "Updating notifications…" : "Mark all read"}</button>}</div>{error && <p className="field-error mb-3" role="alert">{error}</p>}{!notifications.length ? <div className="empty-state"><h3>No notifications yet</h3><p>Enable monitoring to receive persistent event and investigation updates.</p></div> : <ul className="notification-list">{notifications.map((item) => <li key={item.id}><div><h3>{item.message}</h3><p className="metadata mt-1">{new Date(item.createdAt).toLocaleString()} <span className="mx-1">/</span> {item.readAt ? "Read" : "Unread"}</p></div><span className="notification-list__kind">{item.kind.replaceAll("_", " ")}</span></li>)}</ul>}</div>;
}
