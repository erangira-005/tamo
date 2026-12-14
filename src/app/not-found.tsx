import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
      <Logo />
      <div className="mt-10 grid size-16 place-items-center rounded-2xl bg-sage text-primary"><Compass className="size-7" /></div>
      <h1 className="mt-5 text-3xl font-extrabold text-primary-dark">We couldn&apos;t find that page</h1>
      <p className="mt-2 max-w-md text-muted">The campaign may be private, unpublished or removed — or the link may have a typo.</p>
      <div className="mt-8 flex gap-3">
        <Button asChild><Link href="/explore">Explore campaigns</Link></Button>
        <Button asChild variant="secondary"><Link href="/">Go home</Link></Button>
      </div>
    </main>
  );
}
