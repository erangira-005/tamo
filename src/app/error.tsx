"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
      <div className="grid size-16 place-items-center rounded-2xl bg-danger/10 text-danger"><AlertTriangle className="size-7" /></div>
      <h1 className="mt-5 text-3xl font-extrabold text-primary-dark">Something went wrong</h1>
      <p className="mt-2 max-w-md text-muted">Please try again. If it keeps happening, contact support.</p>
      <div className="mt-8 flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="secondary"><Link href="/">Go home</Link></Button>
      </div>
    </main>
  );
}
