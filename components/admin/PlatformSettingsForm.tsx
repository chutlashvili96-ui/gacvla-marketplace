import { updatePlatformSettings } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { categories } from "@/lib/data/categories";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import type { PlatformSettings } from "@/lib/platform-settings";
import type { ListingType } from "@/lib/types";

const t = getDictionary(defaultLocale);
const typeLabels: Record<ListingType, string> = { sell: "იყიდება", exchange: "იცვლება", free: "უფასოა (ვაჩუქებ)", wanted: "ვეძებ" };

/** Admin switch for launch mode: payments, listing types and hidden categories. */
export function PlatformSettingsForm({ settings }: { settings: PlatformSettings }) {
  return (
    <section aria-labelledby="platform-settings-title" className="mt-8 rounded-2xl p-5 ring-1 ring-line sm:p-6">
      <h2 id="platform-settings-title" className="font-bold text-ink">პლატფორმის პარამეტრები</h2>
      <p className="mt-1 text-sm text-slate">
        ამჟამად: {settings.paymentsEnabled ? "ფასიანი გაყიდვა ჩართულია" : "მხოლოდ გაცვლა და გაჩუქება (გადახდები გამორთულია)"}.
        დამალული განცხადებები არ იშლება — უბრალოდ აღარ ჩანს საჯაროდ.
      </p>
      <form action={updatePlatformSettings} className="mt-5 grid gap-6 sm:grid-cols-2">
        <fieldset>
          <legend className="text-[13px] font-semibold text-ink-soft">განცხადების ტიპები</legend>
          <div className="mt-2 space-y-2">
            {(Object.keys(typeLabels) as ListingType[]).map((type) => (
              <label key={type} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="types" value={type} defaultChecked={settings.enabledListingTypes.includes(type)} className="size-4 accent-saperavi" />
                {typeLabels[type]}
              </label>
            ))}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" name="payments" defaultChecked={settings.paymentsEnabled} className="size-4 accent-saperavi" />
            გადახდები და ფასები ჩართულია
          </label>
          <p className="mt-1 text-xs text-muted">ჩართვამდე დარწმუნდი, რომ BOG Split აქტიურია და დაბრუნების წესები შეთანხმებულია. მოითხოვს „იყიდება“ ტიპს.</p>
        </fieldset>
        <fieldset>
          <legend className="text-[13px] font-semibold text-ink-soft">დამალული კატეგორიები</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {categories.map((c) => (
              <label key={c.slug} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="hidden" value={c.slug} defaultChecked={settings.hiddenCategorySlugs.includes(c.slug)} className="size-4 accent-saperavi" />
                {t.categories[c.slug]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <ConfirmButton
            confirmMessage="შეცვლილი პარამეტრები მაშინვე გავრცელდება მთელ საიტზე. დარწმუნებული ხარ? თუ ფასიან გაყიდვას რთავ: BOG Split აქტიურია და დაბრუნების წესები შეთანხმებულია?"
            className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] bg-saperavi px-4 text-sm font-semibold text-white hover:bg-saperavi-deep"
          >
            პარამეტრების შენახვა
          </ConfirmButton>
        </div>
      </form>
    </section>
  );
}
