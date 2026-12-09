import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-georgian/wdth.css";
import "@/styles/globals.css";

import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { FavoritesProvider } from "@/components/listings/FavoritesProvider";
import { ChatAssistant } from "@/components/chat/ChatAssistant";
import { NavigationTracker } from "@/components/layout/NavigationTracker";
import { defaultLocale } from "@/lib/i18n";
import { getSiteDictionary } from "@/lib/i18n/site";
import { getPlatformSettings } from "@/lib/platform-settings";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gacvla-marketplace.vercel.app";

export async function generateMetadata(): Promise<Metadata> {
  const t = getSiteDictionary(await getPlatformSettings());
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: `${t.brand.name} — ${t.brand.tagline.join(", ")}`,
      template: `%s — ${t.brand.name}`,
    },
    description: t.footer.blurb,
    applicationName: t.brand.name,
    openGraph: { siteName: t.brand.name, locale: "ka_GE", type: "website" },
    icons: { apple: "/icons/icon-180.png" },
    appleWebApp: { capable: true, title: t.brand.name, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const t = getSiteDictionary(await getPlatformSettings());
  return (
    <html lang={defaultLocale}>
      <body className="flex min-h-dvh flex-col">
        <FavoritesProvider>
        <SiteHeader t={t} />
        <main className="flex-1">{children}</main>
        <SiteFooter t={t} />
        <MobileTabBar t={t} />
        <Suspense fallback={null}><ChatAssistant enabled={Boolean(process.env.GEMINI_API_KEY)} /></Suspense>
        </FavoritesProvider>
        <Suspense fallback={null}><NavigationTracker /></Suspense>
      </body>
    </html>
  );
}
