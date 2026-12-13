"use client";

import Image from "next/image";
import { useState } from "react";
import { NATIVE_SOL_MINT } from "@/modules/treasury/types";

const SOLANA_LOGO_BASE_URL = "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana";

export function tokenLogoUrl(mintAddress: string): string {
  return mintAddress === NATIVE_SOL_MINT
    ? `${SOLANA_LOGO_BASE_URL}/info/logo.png`
    : `${SOLANA_LOGO_BASE_URL}/assets/${encodeURIComponent(mintAddress)}/logo.png`;
}

export function TokenLogo({ mintAddress, symbol, size = 36, identified = true }: { mintAddress: string; symbol: string; size?: number; identified?: boolean }) {
  const source = tokenLogoUrl(mintAddress);
  const [failedSource, setFailedSource] = useState<string | null>(null);

  if (!identified || failedSource === source) return <span className="asset-mark" aria-hidden="true">{symbol.slice(0, 3)}</span>;

  return <span className="asset-mark asset-mark--image">
    <Image
      key={source}
      src={source}
      alt=""
      width={size}
      height={size}
      sizes={`${size}px`}
      onError={() => setFailedSource(source)}
    />
  </span>;
}
