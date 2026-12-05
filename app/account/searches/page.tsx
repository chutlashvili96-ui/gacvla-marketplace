import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RequireUser } from "@/components/auth/RequireUser";
import { BackButton } from "@/components/ui/BackButton";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/auth/session";
import { categories } from "@/lib/data/categories";
import { cities } from "@/lib/data/locations";
import { getDictionary } from "@/lib/i18n";
import type { CategorySlug } from "@/lib/types";
import { routes } from "@/lib/routes";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteSavedSearch } from "./actions";

export const metadata: Metadata = { title: "შენახული ძიებები", robots: { index: false } };

const typeNames: Record<string, string> = { sell: "იყიდება", exchange: "იცვლება", free: "უფასოა", wanted: "ვეძებ" };

export default function SavedSearchesPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <RequireUser returnTo="/account/searches"><Content /></RequireUser>
    </Suspense>
  );
}

interface SearchRow { id: string; q: string; city: string; category: string; listing_type: string }
interface NoteRow { id: string; read_at: string | null; listing_id: string; listings: { title: string } | { title: string }[] | null }

async function Content() {
  const user = await getCurrentUser();
  const supabase = await createSupabaseServerClient();
  if (!user || !supabase) return null;
  const [{ data: searches }, { data: notes }] = await Promise.all([
    supabase.from("saved_searches").select("id,q,city,category,listing_type").order("created_at", { ascending: false }),
    supabase.from("notifications").select("id,read_at,listing_id,listings(title)").order("created_at", { ascending: false }).limit(30),
  ]);
  const noteRows = (notes ?? []) as unknown as NoteRow[];
  const fresh = noteRows.filter((n) => !n.read_at).length;
  // Opening the page counts as seeing them.
  if (fresh) await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);

  const dict = getDictionary();
  const label = (s: SearchRow) => [
    s.q && `„${s.q}“`,
    categories.some((c) => c.slug === s.category) && dict.categories[s.category as CategorySlug],
    typeNames[s.listing_type],
    cities.find((c) => c.slug === s.city)?.name,
  ].filter(Boolean).join(" · ");
  const href = (s: SearchRow) => {
    const p = new URLSearchParams();
    if (s.q) p.set("q", s.q);
    if (s.city) p.set("city", s.city);
    if (s.category) p.set("category", s.category);
    if (s.listing_type) p.set("type", s.listing_type);
    return `${routes.search}?${p.toString()}`;
  };

  return (
    <Container className="py-8 sm:py-10">
      <BackButton fallbackHref={routes.account} />
      <h1 className="type-display mt-5 text-3xl text-ink sm:text-4xl">შენახული ძიებები</h1>

      <section className="mt-6" aria-labelledby="new-title">
        <h2 id="new-title" className="type-heading text-xl text-ink">ახალი შესაბამისი განცხადებები{fresh ? ` (${fresh})` : ""}</h2>
        {noteRows.length ? (
          <ul className="mt-3 divide-y divide-line rounded-2xl ring-1 ring-line">
            {noteRows.map((n) => {
              const title = Array.isArray(n.listings) ? n.listings[0]?.title : n.listings?.title;
              return (
                <li key={n.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                  <Link href={routes.listing(n.listing_id)} className="font-semibold text-ink underline underline-offset-4">{title ?? "განცხადება"}</Link>
                  {!n.read_at && <span className="rounded-full bg-saperavi px-2 py-0.5 text-[11px] font-bold text-white">ახალი</span>}
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-3 text-sm text-slate">ჯერ ახალი შესაბამისი განცხადება არ გამოჩენილა.</p>}
      </section>

      <section className="mt-10" aria-labelledby="saved-title">
        <h2 id="saved-title" className="type-heading text-xl text-ink">შენი ძიებები</h2>
        {searches?.length ? (
          <ul className="mt-3 divide-y divide-line rounded-2xl ring-1 ring-line">
            {(searches as SearchRow[]).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <Link href={href(s)} className="font-semibold text-ink underline underline-offset-4">{label(s) || "ძიება"}</Link>
                <form action={deleteSavedSearch}><input type="hidden" name="id" value={s.id} /><button type="submit" className="text-slate underline underline-offset-4 hover:text-ink">წაშლა</button></form>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 rounded-2xl bg-mist p-5 text-sm text-slate">
            ძიება ჯერ არ გაქვს შენახული. გახსენი ძიება, მიუთითე სიტყვა ან ფილტრი და დააჭირე „შეინახე ძიება“.
            <div className="mt-3"><Link href={routes.search} className={buttonClasses({ variant: "primary" })}>ძიებაზე გადასვლა</Link></div>
          </div>
        )}
      </section>
    </Container>
  );
}
