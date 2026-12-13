"use client";

import { AlertTriangle } from "lucide-react";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <main className="page-shell state-page"><div className="panel state-card p-8"><AlertTriangle className="state-card__icon" size={30} /><h1>This treasury view could not load</h1><p>The data provider or application returned an unexpected error. Retry the request without losing your current route.</p><div className="state-card__actions"><button className="button button-primary" onClick={retry}>Retry loading evidence</button></div></div></main>;
}
