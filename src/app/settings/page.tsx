import { BellRing, Bot, Database, KeyRound, Radio, ShieldCheck } from "lucide-react";
import { DashboardNav } from "@/components/dashboard-nav";
import { MonitoringForm } from "@/components/monitoring-form";
import { TreasurySearch } from "@/components/treasury-search";
import { env } from "@/lib/env";
import { shortenAddress } from "@/lib/format";
import { getTreasuryDashboard } from "@/modules/treasury/dashboard";
import { getSessionUser } from "@/modules/wallets/auth";
import { NotificationList } from "@/components/notification-list";
import { getWalletNotifications } from "@/modules/notifications/service";
import { getWallet } from "@/modules/treasury/repository";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ wallet?: string }> }) {
  const { wallet: address } = await searchParams;
  if (!address) return <main className="page-shell page-main"><header className="page-header"><div><h1 className="page-title">Treasury settings</h1><p className="page-description">Choose a treasury to configure monitoring and review private notifications.</p></div></header><div className="max-w-2xl"><TreasurySearch large /></div></main>;
  const user = await getSessionUser();
  const dashboard = await getTreasuryDashboard(address, user?.id);
  if (!dashboard) return <main className="page-shell page-main"><div className="max-w-2xl"><TreasurySearch initialValue={address} large /></div></main>;
  const wallet = await getWallet(address);
  const notifications = dashboard.canEdit && wallet ? await getWalletNotifications(wallet.id) : [];
  const providers = [
    { icon: Database, name: "CoinGecko", status: env.COINGECKO_PLAN, detail: env.COINGECKO_PLAN === "keyless" ? "Price and history are available. Onchain pool requests require an API key." : "An authenticated plan is configured. Live entitlement is verified by requests." },
    { icon: Bot, name: "Investigation model", status: env.aiConfigured ? "configured" : "not configured", detail: env.aiConfigured ? "Tool-driven AI investigations are enabled." : "Deterministic evidence briefs clearly label AI unavailability." },
    { icon: ShieldCheck, name: "Solana RPC", status: "mainnet-beta", detail: "Read-only balances and SPL token accounts. No key custody." }
  ];
  return <main className="page-shell page-main page-main--narrow"><header className="page-header"><div><h1 className="page-title">Settings & integrations</h1><p className="page-description">Monitoring, provider availability, and private notifications for {shortenAddress(address, 6)}.</p></div></header><DashboardNav address={address} active="settings" />
    <div className="settings-stack"><section className="settings-section"><div className="section-heading"><div><h2 className="section-title flex items-center gap-2"><Radio size={20} />Autonomous monitoring</h2><p className="section-description">Scheduled snapshots feed risk evaluation, deduplicated events, and investigation jobs.</p></div><StatusBadge value={dashboard.wallet.monitoringEnabled ? "available" : "pending"} label={dashboard.wallet.monitoringEnabled ? "Monitoring enabled" : "Monitoring disabled"} /></div><MonitoringForm walletAddress={address} initialEnabled={dashboard.wallet.monitoringEnabled} initialInterval={dashboard.wallet.monitoringIntervalMinutes ?? 60} canEdit={dashboard.canEdit} /></section>
      <section className="settings-section"><div className="section-heading"><div><h2 className="section-title flex items-center gap-2"><KeyRound size={20} />Provider status</h2><p className="section-description">Credentials are read only on the server. No secrets are exposed to this page.</p></div></div><div className="provider-list">{providers.map((provider) => <div key={provider.name} className="provider-row"><provider.icon size={19} strokeWidth={1.7} /><h3>{provider.name}</h3><p>{provider.detail}</p><StatusBadge value={provider.status === "configured" ? "available" : provider.status} label={provider.status} showIcon={false} /></div>)}</div></section>
      <section className="settings-section"><div className="section-heading"><div><h2 className="section-title flex items-center gap-2"><BellRing size={20} />Notifications</h2><p className="section-description">Private in-app updates. Telegram and email are not configured.</p></div></div><NotificationList walletAddress={address} notifications={notifications} canEdit={dashboard.canEdit} /></section>
    </div>
  </main>;
}
