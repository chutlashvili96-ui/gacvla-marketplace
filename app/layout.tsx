import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-georgian/wdth.css";
import "@/styles/globals.css";

import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { defaultLocale, getDictionary } from "@/lib/i18n";

const t = getDictionary(defaultLocale);

export const metadata: Metadata = {
  title: {
    default: `${t.brand.name} — ${t.brand.tagline.join(", ")}`,
    template: `%s — ${t.brand.name}`,
  },
  description: t.footer.blurb,
  applicationName: t.brand.name,
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={defaultLocale}>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader t={t} />
        <main className="flex-1">{children}</main>
        <SiteFooter t={t} />
        <MobileTabBar t={t} />
      </body>
    </html>
  );
}
