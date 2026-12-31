import type { Metadata } from "next";
import { Bell, CheckCheck, HandCoins, ShieldAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { markNotificationsRead, openNotification } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: notifications } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  const unread = (notifications ?? []).filter((n) => !n.is_read).length;

  return (
    <>
      <PageHeader title="Notifications" description={unread ? `${unread} unread` : "You're all caught up."}
        actions={unread > 0 && (
          <form action={async () => { "use server"; await markNotificationsRead(); }}>
            <Button variant="secondary" type="submit"><CheckCheck /> Mark all as read</Button>
          </form>
        )} />
      {!notifications?.length ? (
        <EmptyState icon={Bell} title="No notifications yet" description="You'll be notified here when someone contributes to your campaigns." />
      ) : (
        <Card className="divide-y divide-line">
          {notifications.map((n) => {
            const Icon = n.notification_type === "contribution" ? HandCoins : n.notification_type === "moderation" ? ShieldAlert : Bell;
            return (
              <div key={n.id} className={`flex gap-4 p-4 sm:p-5 ${n.is_read ? "" : "bg-gold/[0.07]"}`}>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sage text-primary"><Icon className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold">{n.title} {!n.is_read && <span className="ml-1 inline-block size-2 rounded-full bg-danger align-middle" aria-label="Unread" />}</p>
                    <p className="text-xs text-muted">{formatDateTime(n.created_at)}</p>
                  </div>
                  <p className="mt-0.5 text-sm text-ink/80">{n.message}</p>
                  {n.link?.startsWith("/") && (
                    <form action={openNotification} className="mt-1">
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="link" value={n.link} />
                      <button type="submit" className="text-sm font-semibold text-primary hover:underline">View</button>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
