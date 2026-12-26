import type { Metadata } from "next";
import { GivenList } from "./given-list";

export const metadata: Metadata = { title: "Gifts you've given", robots: { index: false } };

export default function GivenPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl text-primary">Gifts you&apos;ve given</h1>
      <p className="mt-3 text-muted">Saved on this phone or computer only, so you can find your receipts again. Nobody else can see this list.</p>
      <GivenList />
    </div>
  );
}
