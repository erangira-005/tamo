import { Logo } from "@/components/layout/logo";
import { brand } from "@/config/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <main id="main" className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</main>
      </div>
      <aside className="relative hidden overflow-hidden bg-wall lg:block" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative local image */}
        <img src="/images/impano/scenes/groupgift.jpg" alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-12 pt-40">
          <p className="serif max-w-md text-4xl leading-tight text-white">{brand.tagline}</p>
          <p className="mt-3 max-w-sm text-white/80">Weddings, birthdays, new homes and big steps, all in one list.</p>
        </div>
      </aside>
    </div>
  );
}
