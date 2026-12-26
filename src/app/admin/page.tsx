import Link from "next/link";
import { AlertTriangle, Ban, Clock, FlaskConical, Megaphone, Users, Wallet, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/utils/money";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";

export default async function AdminOverviewPage() {
  const supabase = await createClient();
  const [{ data, error }, { data: attentionData }] = await Promise.all([supabase.rpc("admin_overview"), supabase.rpc("admin_attention")]);
  if (error || !data) return <p className="text-danger">Could not load the overview.</p>;
  const o = data as Record<string, number>;
  const a = (attentionData ?? {}) as Record<string, number>;
  const attention = [
    { n: a.open_reports, text: "reported lists to review", href: "/admin/reports" },
    { n: a.direct_unconfirmed_3d, text: "direct payments not confirmed by the organizer for 3+ days", href: "/admin/payments" },
    { n: a.live_campaigns_without_payout, text: "active lists with no number for guests to send money to", href: "/admin/campaigns" },
    { n: a.pending_over_1h, text: "provider payments pending for over an hour", href: "/admin/payments" },
  ].filter((x) => Number(x.n) > 0);
  return (
    <>
      <h1 className="text-3xl text-primary-dark">Platform overview</h1>
      <p className="mt-1 text-muted">Real and demo money are always reported separately.</p>
      <section className="mt-6 rounded-lg border border-line bg-paper p-5" aria-labelledby="attention">
        <h2 id="attention" className="text-2xl">Needs attention</h2>
        {attention.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing right now. {Number(a.new_campaigns_7d) > 0 && `${a.new_campaigns_7d} new lists this week.`}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {attention.map((x) => (
              <li key={x.text} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span><strong className="figure text-base text-primary">{x.n}</strong> {x.text}</span>
                <Link href={x.href} className="shrink-0 font-semibold text-primary underline">Open</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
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
