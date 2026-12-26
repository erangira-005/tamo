import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { DemoBanner } from "@/components/layout/demo-banner";
import { AdminNav } from "./admin-nav";

export const metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side role check from the database — not a hidden link.
  await requireAdmin();
  return (
    <>
      <DemoBanner />
      <header className="border-b border-line bg-primary-dark text-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <p className="flex items-center gap-2 font-bold"><ShieldCheck className="size-5 text-gold" /> Impano Admin</p>
          <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-paper/80 hover:text-paper"><ArrowLeft className="size-4" /> Back to dashboard</Link>
        </div>
        <AdminNav />
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}
