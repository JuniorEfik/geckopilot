import Link from "next/link";
import { ArrowRight, ChartNoAxesCombined, DatabaseZap, Eye, FileCheck2, ScanSearch, ShieldCheck, WalletCards } from "lucide-react";
import { TreasurySearch } from "@/components/treasury-search";

const EXAMPLE_WALLET = "83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri";

const reviewRows = [
  { icon: WalletCards, title: "Balance discovery", text: "Native SOL and aggregated SPL positions read from Solana RPC." },
  { icon: ChartNoAxesCombined, title: "Market evidence", text: "CoinGecko prices, history, pool reserves, and source timestamps." },
  { icon: ScanSearch, title: "Risk investigation", text: "Deterministic findings with evidence-linked observations and limitations." },
  { icon: FileCheck2, title: "Authorization record", text: "Policy-sized proposals that remain separate from executed transactions." }
];

const workflow = [
  { icon: WalletCards, title: "Discover", text: "Read actual balances and keep unresolved assets visible instead of valuing them at zero." },
  { icon: ChartNoAxesCombined, title: "Evaluate", text: "Apply allocation, concentration, market, liquidity, and freshness rules in deterministic code." },
  { icon: ScanSearch, title: "Investigate", text: "Collect timestamped evidence through bounded, read-only tools and retain every source." },
  { icon: FileCheck2, title: "Propose", text: "Calculate a policy response with explicit assumptions. A treasury owner records the decision." }
];

export default function Home() {
  return (
    <main>
      <section className="page-shell landing-hero">
        <div>
          <h1 className="hero-title">Your Solana treasury, read as a risk record.</h1>
          <p className="hero-lede">Inspect public balances, evaluate treasury policy, and investigate market changes with the source evidence still attached.</p>
          <div className="hero-search"><TreasurySearch large /></div>
          <div className="hero-notes"><span>Read-only inspection. No wallet connection required.</span><Link href={`/treasury/${EXAMPLE_WALLET}`} className="text-link inline-flex items-center gap-1">Open a live public treasury <ArrowRight size={14} /></Link></div>
        </div>
        <aside className="panel review-record" aria-labelledby="review-record-title">
          <div className="review-record__header"><h2 className="review-record__title" id="review-record-title">Inside every treasury review</h2><p className="metadata mt-2">One operating record from balance discovery to human decision.</p></div>
          <ul className="review-record__list">{reviewRows.map((row) => <li key={row.title} className="review-record__row"><row.icon size={20} strokeWidth={1.7} /><div><h3>{row.title}</h3><p>{row.text}</p></div></li>)}</ul>
          <div className="review-record__footer"><Link href={`/agent/250a4b9b-bebe-4f2a-9a44-8723da4d7bbe`} className="text-link text-sm">Read an investigation record</Link></div>
        </aside>
      </section>

      <section className="page-shell operating-facts" aria-label="Operating boundaries">
        <div><h2>Public by default</h2><p>Inspect any valid Solana address without connecting a wallet or depositing funds.</p></div>
        <div><h2>Missing data stays visible</h2><p>Unavailable prices and stale observations are labeled, never silently replaced with demo values.</p></div>
        <div><h2>No unattended transfers</h2><p>Investigations and proposals are read-only. Wallet signatures prove ownership for private settings.</p></div>
      </section>

      <section className="page-shell workflow-section">
        <div className="workflow-intro"><h2>From public balances to an authorized response</h2><p>Every stage has a distinct responsibility. Market observations do not become model memories, and recommendations do not become transactions.</p></div>
        <ul className="workflow-ledger">{workflow.map((item) => <li key={item.title}><item.icon size={22} strokeWidth={1.6} /><h3>{item.title}</h3><p>{item.text}</p></li>)}</ul>
      </section>

      <section className="page-shell architecture-band">
        <div className="architecture-copy"><h2>Models explain. Rules decide.</h2><p>Risk thresholds run outside the language model. Reports distinguish observations from interpretation, and every financial action stops at the treasury owner’s authorization boundary.</p><Link href={`/treasury/${EXAMPLE_WALLET}`} className="button button-primary">Inspect the live treasury <ArrowRight size={16} /></Link></div>
        <ul className="architecture-list">
          <li><DatabaseZap size={20} /><div><h3>Traceable evidence</h3><p>Provider, endpoint, source time, retrieval time, freshness, and availability remain attached.</p></div></li>
          <li><Eye size={20} /><div><h3>Visible uncertainty</h3><p>Potential explanations are labeled as unverified, alongside the limits of the available evidence.</p></div></li>
          <li><ShieldCheck size={20} /><div><h3>Controlled autonomy</h3><p>Monitoring can run on schedule. Transaction authorization remains with the treasury owner.</p></div></li>
        </ul>
      </section>
    </main>
  );
}
