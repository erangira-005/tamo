import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

export const publicNav = [
  { href: "/explore", label: "Find a list" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/help", label: "Help" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/90 backdrop-blur-md [body:has(#home-hero)_&]:border-wall [body:has(#home-hero)_&]:bg-wall/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
          {publicNav.map((item) => (
            <Link key={item.href} href={item.href} className="text-[15px] font-medium text-ink/80 transition-colors hover:text-primary">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <Button asChild variant="secondary" size="sm"><Link href="/dashboard">Dashboard</Link></Button>
          ) : (
            <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
          )}
          <Button asChild size="sm"><Link href="/dashboard/campaigns/new">Create your list</Link></Button>
        </div>
        <MobileMenu signedIn={Boolean(user)} />
      </div>
    </header>
  );
}
