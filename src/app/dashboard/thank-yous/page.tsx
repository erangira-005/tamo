import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getMyContributions } from "@/lib/data/dashboard";
import { PageHeader } from "@/components/dashboard/page-header";
import { ThankYouList } from "./thank-you-list";

export const metadata: Metadata = { title: "Thank-yous" };

export default async function ThankYousPage() {
  await requireUser();
  const rows = (await getMyContributions()).filter((r) => r.status === "successful");
  return (
    <>
      <PageHeader title="Thank-yous" description="Everyone who gave, so nobody is forgotten. Only you can see this list." />
      <ThankYouList rows={rows} />
    </>
  );
}
