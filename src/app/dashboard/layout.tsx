import Link from "next/link";
import { LogOut, Plus, Settings } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getUnreadNotificationCount } from "@/lib/data/dashboard";
import { DemoBanner } from "@/components/layout/demo-banner";
import { Logo } from "@/components/layout/logo";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Server-side check on every dashboard request (not just the proxy redirect).
  const user = await requireUser();
  const unread = await getUnreadNotificationCount(user.id);
  const isAdmin = user.profile.role === "admin";

  return (
    <>
      <DemoBanner />
      <div className="flex flex-1">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-paper px-4 py-6 lg:flex">
          <Logo className="px-2" />
          <Button asChild className="mt-8 w-full"><Link href="/dashboard/campaigns/new"><Plus /> New campaign</Link></Button>
          <div className="mt-6 flex-1"><SidebarNav unread={unread} isAdmin={isAdmin} /></div>
          <div className="flex items-center gap-3 border-t border-line pt-4">
            <Avatar name={user.profile.full_name} src={user.profile.avatar_url} className="size-9" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.profile.full_name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <form action="/auth/signout" method="post">
              <button className="grid size-9 place-items-center rounded-full text-muted hover:bg-sage hover:text-ink" aria-label="Sign out" title="Sign out"><LogOut className="size-4" /></button>
            </form>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
            <Logo />
            <div className="flex items-center gap-1">
              {isAdmin && <Button asChild size="sm" variant="ghost"><Link href="/admin">Admin</Link></Button>}
              <Button asChild size="sm"><Link href="/dashboard/campaigns/new"><Plus /> New</Link></Button>
              <Link href="/dashboard/settings" className="grid size-9 place-items-center rounded-full text-muted hover:bg-sage" aria-label="Settings"><Settings className="size-4" /></Link>
              <form action="/auth/signout" method="post">
                <button className="grid size-9 place-items-center rounded-full text-muted hover:bg-sage" aria-label="Sign out"><LogOut className="size-4" /></button>
              </form>
            </div>
          </header>
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">{children}</main>
        </div>
      </div>
      <SidebarNav unread={unread} isAdmin={isAdmin} variant="bottom" />
    </>
  );
}
