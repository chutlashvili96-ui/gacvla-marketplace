import { ka, type Dictionary } from "./dictionaries/ka";

/**
 * Locale configuration.
 *
 * Georgian ships first. English and Russian are declared so routing,
 * <html lang> and formatting can already be locale-aware; their dictionaries
 * are added as `dictionaries/en.ts` and `dictionaries/ru.ts` (same `Dictionary`
 * shape) and registered in `dictionaries` below.
 */
export const locales = ["ka", "en", "ru"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ka";

/** BCP-47 tags used for Intl number/date formatting. */
export const intlLocale: Record<Locale, string> = {
  ka: "ka-GE",
  en: "en-GB",
  ru: "ru-RU",
};

const dictionaries: Partial<Record<Locale, Dictionary>> = { ka };

export function getDictionary(locale: Locale = defaultLocale): Dictionary {
  return dictionaries[locale] ?? ka;
}

export type { Dictionary };
