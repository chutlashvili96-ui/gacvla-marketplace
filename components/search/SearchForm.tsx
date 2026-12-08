import clsx from "clsx";
import { ChevronDown, MapPin, Search } from "lucide-react";
import { cities } from "@/lib/data/locations";
import type { Dictionary } from "@/lib/i18n";
import { Select } from "@/components/ui/Select";

interface SearchFormProps {
  t: Dictionary;
  variant?: "hero" | "compact";
  defaultCity?: string;
  className?: string;
  id?: string;
}

/**
 * Plain GET form to /search — works without JavaScript and keeps the query
 * in the URL (shareable, crawlable). The results page arrives in Phase 2.
 */
export function SearchForm({
  t,
  variant = "compact",
  defaultCity = "tbilisi",
  className,
  id = "search",
}: SearchFormProps) {
  const hero = variant === "hero";

  return (
    <form
      action="/search"
      method="get"
      role="search"
      className={clsx(
        "flex w-full items-stretch bg-paper",
        hero
          ? "flex-col gap-2 rounded-[16px] p-2 shadow-search ring-1 ring-line sm:flex-row sm:gap-0"
          : "h-11 rounded-[var(--radius-control)] ring-1 ring-line-strong focus-within:ring-2 focus-within:ring-saperavi",
        className,
      )}
    >
      <label
        htmlFor={`${id}-q`}
        className={clsx(
          "flex min-w-0 items-center gap-3 sm:flex-1",
          hero ? "h-14 rounded-[12px] px-4 ring-1 ring-line sm:ring-0" : "px-3",
        )}
      >
        <Search
          className={clsx("shrink-0 text-muted", hero ? "size-5" : "size-[18px]")}
          strokeWidth={2}
          aria-hidden="true"
        />
        <span className="sr-only">{t.search.queryLabel}</span>
        <input
          id={`${id}-q`}
          name="q"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={hero ? t.search.placeholder : t.search.placeholderShort}
          className={clsx(
            "w-full min-w-0 bg-transparent text-ink outline-none placeholder:text-muted",
            hero ? "text-[16px]" : "text-[14px]",
          )}
        />
      </label>

      <label
        htmlFor={`${id}-city`}
        className={clsx(
          "relative flex shrink-0 items-center",
          hero
            ? "h-14 rounded-[12px] ring-1 ring-line sm:w-56 sm:rounded-none sm:border-l sm:border-line sm:ring-0"
            : "hidden border-l border-line xl:flex",
        )}
      >
        <span className="sr-only">{t.search.cityLabel}</span>
        <MapPin
          className={clsx(
            "pointer-events-none absolute text-slate",
            hero ? "left-4 size-[18px]" : "left-3 size-4",
          )}
          aria-hidden="true"
        />
        <Select
          id={`${id}-city`}
          name="city"
          defaultValue={defaultCity}
          className={clsx(
            "h-full w-full text-left text-ink-soft",
            hero ? "pl-11 pr-10 text-[15px]" : "w-40 pl-9 pr-8 text-[13px]",
          )}
          hideChevron
        >
          <option value="">{t.search.allGeorgia}</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
        <ChevronDown
          className={clsx(
            "pointer-events-none absolute size-4 text-muted",
            hero ? "right-4" : "right-2.5",
          )}
          aria-hidden="true"
        />
      </label>

      <button
        type="submit"
        className={clsx(
          "inline-flex shrink-0 items-center justify-center gap-2 bg-ink font-semibold text-white transition-colors hover:bg-ink-soft",
          hero
            ? "h-14 rounded-[12px] px-8 text-[15px]"
            : "m-1 rounded-[7px] px-3 text-[13px]",
        )}
      >
        {hero ? t.search.submit : <Search className="size-4" aria-label={t.search.submit} />}
      </button>
    </form>
  );
}
