import Link from "next/link";
import { AlertTriangle, Ban, Clock, FlaskConical, Megaphone, Users, Wallet, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/utils/money";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";

export default async function AdminOverviewPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview");
  if (error || !data) return <p className="text-danger">Could not load the overview.</p>;
  const o = data as Record<string, number>;
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Platform overview</h1>
      <p className="mt-1 text-muted">Real and demo money are always reported separately.</p>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard highlight label="Real successful volume" value={formatMoney(o.successful_volume_real)} hint="Live payments only" icon={Wallet} />
        <StatCard label="Demo volume (simulated)" value={formatMoney(o.successful_volume_demo)} hint="Not real money" icon={FlaskConical} />
        <StatCard label="Users" value={String(o.total_users)} icon={Users} />
        <StatCard label="Campaigns" value={String(o.total_campaigns)} hint={`${o.active_campaigns} active`} icon={Megaphone} />
        <StatCard label="Pending payments" value={String(o.pending_transactions)} icon={Clock} />
        <StatCard label="Failed payments" value={String(o.failed_transactions)} icon={XCircle} />
        <StatCard label="Open reports" value={String(o.open_reports)} icon={AlertTriangle} />
        <StatCard label="Suspended campaigns" value={String(o.suspended_campaigns)} icon={Ban} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild><Link href="/admin/reports">Review reports</Link></Button>
        <Button asChild variant="secondary"><Link href="/admin/campaigns">Moderate campaigns</Link></Button>
        <Button asChild variant="secondary"><Link href="/admin/payments">Payment records</Link></Button>
      </div>
    </>
  );
}
