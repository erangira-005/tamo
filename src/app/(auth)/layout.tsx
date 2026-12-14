import { Logo } from "@/components/layout/logo";
import { brand } from "@/config/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <main id="main" className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</main>
      </div>
      <aside className="relative hidden overflow-hidden bg-primary lg:block" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative local SVG */}
        <img src="/images/community.svg" alt="" className="absolute inset-0 size-full object-cover opacity-60" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary-dark to-transparent p-12 pt-32">
          <p className="max-w-md text-3xl leading-tight font-extrabold text-paper">{brand.tagline}</p>
          <p className="mt-3 max-w-sm text-paper/75">Weddings, birthdays, wishlists and goals — organized in one place.</p>
        </div>
      </aside>
    </div>
  );
}
