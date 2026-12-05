import type { Metadata } from "next";
import { Suspense } from "react";
import { FormMessage } from "@/components/auth/fields";
import { Container } from "@/components/ui/Container";
import { BackButton } from "@/components/ui/BackButton";
import { ListingForm } from "@/components/listings/ListingForm";
import { createListing } from "@/app/listings/new/actions";
import { RequireUser } from "@/components/auth/RequireUser";
import { getPlatformSettings } from "@/lib/platform-settings";
import { listingFieldMessage, type ListingFieldError } from "@/lib/validation/listing";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "განცხადების დამატება" };

export default function NewListingPage({ searchParams }: PageProps<"/listings/new">) {
  return <Suspense fallback={<div className="min-h-[60vh]" />}><NewListingContent searchParams={searchParams} /></Suspense>;
}

async function NewListingContent({ searchParams }: { searchParams: PageProps<"/listings/new">["searchParams"] }) {
  const [params, settings] = await Promise.all([searchParams, getPlatformSettings()]);
  const error = typeof params.error === "string" ? params.error : "";
  const field = typeof params.field === "string" ? params.field as ListingFieldError : null;
  const message = error === "invalid"
    ? (field && listingFieldMessage[field]) || "შეამოწმე სავალდებულო ველები."
    : error === "blocked" ? "ეს განცხადება ვერ დაიდება: ავტომობილები, უძრავი ქონება და აკრძალული ნივთები ამ საიტზე არ გამოიქვეყნება." : error === "limit" ? "დღეში ძალიან ბევრი განცხადება დადე. სცადე ხვალ." : error === "setup"
      ? "განცხადებების ბაზა ჯერ არ არის დაყენებული. გაუშვი Supabase-ის README-ში აღწერილი მიგრაციები."
      : error ? "განცხადება ვერ შეინახა. სცადე თავიდან." : "";
  return (
    <RequireUser returnTo={routes.newListing}>
      <Container className="py-10 sm:py-14">
        <BackButton fallbackHref={routes.home} />
        <h1 className="type-display mt-6 text-3xl text-ink sm:text-4xl">განცხადების დამატება</h1>
        <p className="mt-2 text-sm text-slate">
          {settings.paymentsEnabled
            ? "შეავსე ინფორმაცია, რომ დაინტერესებულმა ადამიანებმა მოგწერონ."
            : "აჩუქე ან გაცვალე ნივთი, რომელიც აღარ გჭირდება — ვიღაცას ზუსტად ის სჭირდება."}
        </p>
        {message && <div className="mt-5 max-w-3xl"><FormMessage tone="error">{message}</FormMessage></div>}
        <ListingForm action={createListing} settings={settings} submitLabel="განცხადების გამოქვეყნება" />
        <p className="mt-4 max-w-3xl text-[12.5px] text-muted">ავტომობილები და უძრავი ქონება აქ არ განთავსდება. გამოქვეყნების შემდეგ შეძლებ ფოტოების დამატებას (მაქსიმუმ 6).</p>
      </Container>
    </RequireUser>
  );
}
