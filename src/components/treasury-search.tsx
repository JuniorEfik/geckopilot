"use client";

import { FormEvent, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { PublicKey } from "@solana/web3.js";
import { ArrowRight, LoaderCircle, Search } from "lucide-react";

export function TreasurySearch({ initialValue = "", large = false }: { initialValue?: string; large?: boolean }) {
  const [address, setAddress] = useState(initialValue);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const errorId = useId();

  function validate(value = address) {
    if (!value.trim()) return "Enter a public Solana wallet address.";
    try {
      new PublicKey(value.trim());
      return "";
    } catch {
      return "Enter a valid Solana public address.";
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    const canonical = new PublicKey(address.trim()).toBase58();
    setError("");
    setPending(true);
    router.push(`/treasury/${canonical}`);
  }

  return (
    <form onSubmit={submit} className="search-form" noValidate>
      <label className="field-label" htmlFor={errorId}>{large ? "Public treasury address" : "Inspect another treasury"}</label>
      <div className="search-row">
        <div className="search-input-wrap">
          {!large && <Search size={16} aria-hidden="true" />}
          <input id={errorId} value={address} onChange={(event) => { setAddress(event.target.value); if (error) setError(""); }} onBlur={() => { if (address.trim()) setError(validate()); }} className="input" placeholder="83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri" autoComplete="off" inputMode="text" spellCheck={false} aria-invalid={Boolean(error)} aria-describedby={error ? `${errorId}-error` : undefined} disabled={pending} />
        </div>
        <button className="button button-primary" type="submit" disabled={pending}>{pending ? <LoaderCircle size={16} className="animate-spin" /> : <ArrowRight size={16} />}{pending ? "Opening treasury…" : "Analyze treasury"}</button>
      </div>
      {error && <p id={`${errorId}-error`} className="field-error" role="alert">{error}</p>}
    </form>
  );
}
