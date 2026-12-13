import { DashboardNav } from "@/components/dashboard-nav";
import { PolicyForm } from "@/components/policy-form";
import { TreasurySearch } from "@/components/treasury-search";
import { getTreasuryDashboard } from "@/modules/treasury/dashboard";
import { getSessionUser } from "@/modules/wallets/auth";
import { shortenAddress } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PoliciesPage({ searchParams }: { searchParams: Promise<{ wallet?: string }> }) {
  const { wallet: address } = await searchParams;
  if (!address) return <main className="page-shell page-main"><header className="page-header"><div><h1 className="page-title">Choose a treasury for risk policies</h1><p className="page-description">Review measured exposure, configure thresholds, and understand what each breach triggers.</p></div></header><div className="max-w-2xl"><TreasurySearch large /></div></main>;
  const user = await getSessionUser();
  const dashboard = await getTreasuryDashboard(address, user?.id);
  if (!dashboard) return <main className="page-shell page-main"><div className="max-w-2xl"><TreasurySearch initialValue={address} large /><p className="notice mt-6">Analyze this wallet before configuring policies.</p></div></main>;
  return <main className="page-shell page-main page-main--narrow"><header className="page-header"><div><h1 className="page-title">Treasury risk policies</h1><p className="page-description">Explicit, versioned thresholds for {shortenAddress(address, 6)}, evaluated by deterministic code.</p></div></header><DashboardNav address={address} active="policies" /><PolicyForm walletAddress={address} initialConfig={dashboard.assessment.policy} initialVersion={dashboard.assessment.policyVersion} canEdit={dashboard.canEdit} snapshot={dashboard.snapshot} violations={dashboard.assessment.violations} /></main>;
}
