import { defaultLocale, getDictionary, type Dictionary, type Locale } from "@/lib/i18n";

/** Settings fields that change site copy (structurally compatible with PlatformSettings). */
interface CopySettings {
  paymentsEnabled: boolean;
}

/**
 * Dictionary adjusted to platform settings. While payments are off (launch mode:
 * exchange & giveaway only) every mention of buying and selling is replaced.
 */
export function getSiteDictionary(settings: CopySettings, locale: Locale = defaultLocale): Dictionary {
  const t = getDictionary(locale);
  if (settings.paymentsEnabled) return t;
  return {
    ...t,
    brand: { ...t.brand, tagline: ["გაცვალე", "გააჩუქე"] },
    hero: {
      ...t.hero,
      title: "იპოვე. გაცვალე. გააჩუქე.",
      lead: "აღმოაჩინე საინტერესო ნივთები, გაცვალე ის, რაც აღარ გჭირდება, და მიეცი ნივთებს ახალი სიცოცხლე.",
    },
    sections: {
      ...t.sections,
      recentLead: "ბოლოს დამატებული ნივთები გასაცვლელად და გასაჩუქებლად.",
    },
    cta: {
      ...t.cta,
      body: "დაამატე განცხადება რამდენიმე წუთში — აჩუქე ან გაცვალე ნივთი, რომელიც სხვას გამოადგება.",
    },
    auth: {
      ...t.auth,
      sidePoints: ["განცხადების დამატება უფასოა", "გაცვალე ან აჩუქე", "შეინახე რჩეული განცხადებები"],
    },
    footer: {
      ...t.footer,
      blurb: "საქართველოს პლატფორმა ნივთების გასაცვლელად და გასაჩუქებლად.",
      safety: "უსაფრთხო გაცვლა",
    },
  };
}
