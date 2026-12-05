"use client";

import { useState } from "react";

export function CopyLinkButton({ url, className }: { url: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          window.prompt("დააკოპირე ბმული:", url);
        }
      }}
    >
      {done ? "დაკოპირდა ✓" : "ბმულის კოპირება"}
    </button>
  );
}
