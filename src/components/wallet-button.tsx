"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";

const WalletMultiButton = dynamic(() => import("@solana/wallet-adapter-react-ui").then((module) => module.WalletMultiButton), { ssr: false });

export function WalletButton() {
  const { publicKey, signMessage, connected } = useWallet();
  const [sessionAddress, setSessionAddress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session").then((response) => response.json()).then((data) => { if (active) setSessionAddress(data.user?.walletAddress ?? null); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function signIn() {
    if (!publicKey || !signMessage) return;
    setBusy(true);
    setError("");
    try {
      const challengeResponse = await fetch("/api/auth/challenge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ publicKey: publicKey.toBase58() }) });
      const challenge = await challengeResponse.json();
      if (!challengeResponse.ok) throw new Error(challenge.error?.message ?? "Unable to create challenge");
      const signature = await signMessage(new TextEncoder().encode(challenge.message));
      const response = await fetch("/api/auth/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ publicKey: publicKey.toBase58(), signature: bs58.encode(signature) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Sign-in failed");
      setSessionAddress(result.user.walletAddress);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  const signedIn = Boolean(publicKey && sessionAddress === publicKey.toBase58());
  return <div className="flex items-center gap-2">{connected && !signedIn && <button className="button button-primary" onClick={signIn} disabled={busy || !signMessage} title={!signMessage ? "This wallet does not support message signing" : undefined}>{busy ? "Verifying…" : "Sign in"}</button>}{signedIn && <span className="status status-success hidden sm:inline-flex"><ShieldCheck size={13} />Verified wallet</span>}<WalletMultiButton />{error && <div className="notice notice--danger wallet-error" role="alert">{error}</div>}</div>;
}
