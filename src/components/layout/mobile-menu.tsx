"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/explore", label: "Explore campaigns" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/help", label: "Help" },
];

export function MobileMenu({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="grid size-10 place-items-center rounded-full text-ink hover:bg-sage md:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </DialogTrigger>
      <DialogContent title="Menu">
        <nav className="flex flex-col" aria-label="Mobile">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="border-b border-line py-3.5 text-base font-semibold">
              {l.label}
            </Link>
          ))}
          <Link href={signedIn ? "/dashboard" : "/login"} onClick={() => setOpen(false)} className="border-b border-line py-3.5 text-base font-semibold">
            {signedIn ? "Dashboard" : "Sign in"}
          </Link>
        </nav>
        <Button asChild size="lg" className="mt-6 w-full">
          <Link href="/dashboard/campaigns/new" onClick={() => setOpen(false)}>Create a campaign</Link>
        </Button>
      </DialogContent>
    </Dialog>
  );
}
