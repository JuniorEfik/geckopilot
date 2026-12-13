import Link from "next/link";

export function DashboardNav({ address, active }: { address: string; active: "treasury" | "agent" | "policies" | "proposals" | "settings" }) {
  const links = [
    ["treasury", "Treasury", `/treasury/${address}`],
    ["agent", "Investigations", `/agent?wallet=${address}`],
    ["policies", "Risk policies", `/policies?wallet=${address}`],
    ["proposals", "Action proposals", `/proposals?wallet=${address}`],
    ["settings", "Settings", `/settings?wallet=${address}`]
  ] as const;
  return <nav className="subnav" aria-label="Treasury sections">{links.map(([key, label, href]) => <Link key={key} href={href} aria-current={active === key ? "page" : undefined}>{label}</Link>)}</nav>;
}
