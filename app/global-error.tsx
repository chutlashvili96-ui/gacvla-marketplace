"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { Sentry.captureException(error); }, [error]);
  return (
    <html lang="ka">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeContent: "center", minHeight: "100vh", textAlign: "center", padding: "1rem" }}>
        <h1>რაღაც არასწორად წავიდა</h1>
        <p>გვერდი ვერ ჩაიტვირთა. სცადე თავიდან.</p>
        <button onClick={reset} style={{ marginTop: "1rem", padding: "0.7rem 1.2rem", fontSize: "1rem" }}>სცადე თავიდან</button>
      </body>
    </html>
  );
}
