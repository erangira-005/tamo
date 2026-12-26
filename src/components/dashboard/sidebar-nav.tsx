"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, HandCoins, Heart, LayoutDashboard, Megaphone, Settings, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/campaigns", label: "My campaigns", icon: Megaphone },
  { href: "/dashboard/contributions", label: "Contributions", icon: HandCoins },
  { href: "/dashboard/thank-yous", label: "Thank-yous", icon: Heart },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function SidebarNav({ unread, isAdmin, variant = "side" }: { unread: number; isAdmin: boolean; variant?: "side" | "bottom" }) {
  const pathname = usePathname();
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

  if (variant === "bottom") {
    return (
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {items.filter((i) => i.href !== "/dashboard/settings").map(({ href, label, icon: Icon, exact }) => (
          <Link key={href} href={href} aria-current={active(href, exact) ? "page" : undefined}
            className={cn("relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold", active(href, exact) ? "text-primary" : "text-muted")}>
            <Icon className="size-5" />
            {label.replace("My ", "")}
            {href.endsWith("notifications") && unread > 0 && <span className="absolute top-1.5 right-[calc(50%-16px)] size-2 rounded-full bg-danger" />}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav aria-label="Dashboard" className="space-y-1">
      {items.map(({ href, label, icon: Icon, exact }) => (
        <Link key={href} href={href} aria-current={active(href, exact) ? "page" : undefined}
          className={cn("flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors",
            active(href, exact) ? "bg-primary text-paper" : "text-ink/75 hover:bg-sage hover:text-ink")}>
          <Icon className="size-[18px]" />
          <span className="flex-1">{label}</span>
          {href.endsWith("notifications") && unread > 0 && (
            <span className={cn("rounded-full px-2 py-0.5 text-[11px]", active(href) ? "bg-paper/20" : "bg-danger text-white")}>{unread}</span>
          )}
        </Link>
      ))}
      {isAdmin && (
        <Link href="/admin" className="mt-4 flex items-center gap-3 rounded-md border border-dashed border-line px-3 py-2.5 text-sm font-semibold text-ink/75 hover:bg-sage">
          <ShieldCheck className="size-[18px]" /> Admin
        </Link>
      )}
    </nav>
  );
}
