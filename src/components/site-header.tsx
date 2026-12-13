"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, ShieldCheck, X } from "lucide-react";
import { WalletButton } from "./wallet-button";

const links = [
  { href: "/", label: "Overview", match: (path: string) => path === "/" },
  { href: "/treasury", label: "Treasury", match: (path: string) => path.startsWith("/treasury") || path.startsWith("/asset") },
  { href: "/agent", label: "Investigations", match: (path: string) => path.startsWith("/agent") },
  { href: "/policies", label: "Policies", match: (path: string) => path.startsWith("/policies") }
];

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="relative z-40 border-b border-[var(--line)] bg-[var(--surface)]">
      <div className="page-shell flex min-h-[72px] items-center justify-between gap-3">
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2" aria-label="GeckoPilot home"><span className="grid size-8 place-items-center rounded-[var(--radius-sm)] bg-[var(--text)] text-[var(--surface)]"><ShieldCheck size={18} strokeWidth={1.8} /></span><span className="text-lg font-semibold tracking-[-.035em]">GeckoPilot</span></Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">{links.map((link) => <Link key={link.href} href={link.href} aria-current={link.match(pathname) ? "page" : undefined} className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text)] aria-current:text-[var(--accent)]">{link.label}</Link>)}</nav>
        <div className="relative flex items-center gap-2"><span className="metadata hidden xl:block">Solana mainnet</span><WalletButton /><button type="button" className="mobile-nav-button size-11 place-items-center rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--surface)]" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button></div>
      </div>
      {menuOpen && <nav id="mobile-navigation" className="absolute inset-x-4 top-[68px] grid rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-2 shadow-lg lg:hidden" aria-label="Mobile navigation">{links.map((link) => <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)} aria-current={link.match(pathname) ? "page" : undefined} className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-sm font-medium hover:bg-[var(--surface-raised)] aria-current:text-[var(--accent)]">{link.label}</Link>)}</nav>}
    </header>
  );
}
