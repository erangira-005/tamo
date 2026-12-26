import type { Metadata, Viewport } from "next";
import "@fontsource/young-serif";
import "@fontsource-variable/hanken-grotesk";
import "./globals.css";
import { brand } from "@/config/brand";
import { site } from "@/config/site";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${brand.name} — ${brand.tagline}`, template: `%s · ${brand.name}` },
  description: brand.description,
  openGraph: { siteName: brand.name, type: "website" },
};

export const viewport: Viewport = {
  themeColor: brand.colors.primary,
  width: "device-width",
  initialScale: 1,
};

/** Brand colours from src/config/brand.ts become CSS variables here. */
const brandCss = `:root{${Object.entries(brand.colors)
  .map(([key, value]) => `--brand-${key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${value}`)
  .join(";")}}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <style dangerouslySetInnerHTML={{ __html: brandCss }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
