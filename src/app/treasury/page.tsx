import { TreasurySearch } from "@/components/treasury-search";

export default function TreasuryIndexPage() {
  return <main className="page-shell state-page"><div className="state-card"><h1>Inspect a public Solana treasury</h1><p>Enter a valid public address to retrieve real balances and market observations. No wallet connection or funds are required.</p><TreasurySearch large /></div></main>;
}
