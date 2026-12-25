import Link from "next/link";
import { Logo } from "./Logo";
import { CookieSettingsButton } from "@/components/analytics/CookieSettingsButton";
import { Container } from "@/components/ui/Container";
import { cities } from "@/lib/data/locations";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n";

export function SiteFooter({ t }: { t: Dictionary }) {
  const columns = [
    {
      title: t.footer.company,
      links: [
        { label: t.footer.about, href: routes.page("about") },
        { label: t.footer.contact, href: routes.page("contact") },
      ],
    },
    {
      title: t.footer.support,
      links: [
        { label: t.footer.help, href: routes.page("help") },
        { label: t.footer.safety, href: routes.page("safety") },
      ],
    },
    {
      title: t.footer.legal,
      links: [
        { label: t.footer.terms, href: routes.page("terms") },
        { label: t.footer.privacy, href: routes.page("privacy") },
      ],
    },
  ];

  return (
    <footer className="mt-10 px-3 pb-24 sm:px-4 lg:pb-4">
    <div className="mx-auto max-w-[1400px] overflow-hidden rounded-[36px] bg-graphite text-white">
      <Container className="grid gap-10 py-12 lg:grid-cols-[1.3fr_2fr] lg:gap-16 lg:py-16">
        <div className="max-w-sm">
          <Logo t={t} tone="light" />
          <p className="mt-4 text-[14px] leading-relaxed text-white/70">{t.footer.blurb}</p>
          <p className="mt-3 text-[13px] leading-relaxed text-white/50">{t.footer.excluded}</p>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="text-[13.5px] font-bold text-white">{col.title}</h2>
              <ul className="mt-3 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[14px] text-white/70 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
                {col.title === t.footer.legal && <li><CookieSettingsButton label={t.analytics.settings} /></li>}
              </ul>
            </nav>
          ))}
          <nav aria-label={t.footer.cities}>
            <h2 className="text-[13.5px] font-bold text-white">{t.footer.cities}</h2>
            <ul className="mt-3 space-y-2.5">
              {cities.slice(0, 6).map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`${routes.search}?city=${c.slug}`}
                    className="text-[14px] text-white/70 transition-colors hover:text-white"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </Container>

      <div className="border-t border-white/10">
        <Container className="flex flex-col gap-2 py-5 text-[13px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {2026} {t.brand.name}. {t.footer.rights}
          </p>
          <p className="text-white/70">{t.brand.tagline.join(" • ")}</p>
        </Container>
      </div>
    </div>
    </footer>
  );
}
