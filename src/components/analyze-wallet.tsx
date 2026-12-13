"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { TreasurySearch } from "./treasury-search";

export function AnalyzeWallet({ address }: { address: string }) {
  const [error, setError] = useState("");
  const started = useRef(false);
  const router = useRouter();
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    fetch("/api/treasury/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address }) }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Treasury analysis failed");
      router.refresh();
    }).catch((caught) => setError(caught instanceof Error ? caught.message : "Treasury analysis failed"));
  }, [address, router]);

  return <main className="page-shell state-page"><div className="panel state-card p-8"><ShieldCheck className="state-card__icon" size={32} strokeWidth={1.5} /><h1>{error ? "Treasury analysis could not finish" : "Discovering treasury evidence"}</h1><p className="address mt-4">{address}</p>{!error ? <><LoaderCircle className="mx-auto mt-6 animate-spin text-[var(--accent)]" size={24} /><p className="mt-4">Reading SOL and SPL accounts, resolving CoinGecko identities, and calculating the snapshot.</p></> : <><p className="notice notice--danger mt-6 text-left" role="alert">{error}</p><TreasurySearch initialValue={address} large /></>}</div></main>;
}
