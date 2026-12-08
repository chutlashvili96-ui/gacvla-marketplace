"use client";

import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { Container } from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";

export default function GlobalRouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error("Route error:", error.digest ?? error.message);
  }, [error]);
  return (
    <Container className="grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="max-w-md">
        <h1 className="type-display text-3xl text-ink">რაღაც არასწორად წავიდა</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-slate">გვერდი ვერ ჩაიტვირთა. სცადე თავიდან, თუ პრობლემა არ გაქრა, დაგვიკავშირდი.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className={buttonClasses({ variant: "primary" })}>სცადე თავიდან</button>
          <Link href="/" className={buttonClasses({ variant: "secondary" })}>მთავარ გვერდზე</Link>
          <Link href="/contact" className={buttonClasses({ variant: "secondary" })}>კონტაქტი</Link>
        </div>
      </div>
    </Container>
  );
}
