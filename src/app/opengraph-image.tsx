import { ImageResponse } from "next/og";

export const alt = "GeckoPilot Solana treasury intelligence";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px", background: "#f3f6f8", color: "#152630", fontFamily: "sans-serif" }}><div style={{ display: "flex", alignItems: "center", gap: "16px", fontSize: 34, fontWeight: 600 }}><div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 52, height: 52, background: "#152630", color: "#ffffff", borderRadius: 6 }}>G</div>GeckoPilot</div><div style={{ display: "flex", flexDirection: "column", gap: "24px" }}><div style={{ fontSize: 68, lineHeight: 1.08, letterSpacing: "-2px", maxWidth: 900 }}>Your Solana treasury, read as a risk record.</div><div style={{ fontSize: 28, color: "#526570", maxWidth: 900 }}>Public balances, deterministic policy checks, and evidence-backed investigations.</div></div><div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#087477" }}><span>Solana mainnet</span><span>CoinGecko market evidence</span></div></div>, size);
}
