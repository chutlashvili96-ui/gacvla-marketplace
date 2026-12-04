"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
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
