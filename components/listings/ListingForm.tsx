import { cities, districts } from "@/lib/data/locations";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { visibleCategories, type PlatformSettings } from "@/lib/platform-settings";
import { LocationPicker } from "@/components/map/LocationPicker";
import type { Listing, ListingType } from "@/lib/types";
import { Select } from "@/components/ui/Select";
import { ListingWizard } from "@/components/listings/ListingWizard";

const t = getDictionary(defaultLocale);
const inputClass = "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-sm text-ink outline-none ring-1 ring-line hover:ring-line-strong focus:ring-2 focus:ring-saperavi";
const labelClass = "mb-1.5 block text-[13px] font-semibold text-ink-soft";

const typeOptions: Record<ListingType, { label: string; hint: string }> = {
  free: { label: "ვაჩუქებ", hint: "ნივთს უფასოდ გადასცემ მსურველს" },
  exchange: { label: "ვცვლი", hint: "ნივთს სხვა ნივთში გაცვლი" },
  sell: { label: "ვყიდი", hint: "ნივთს ფასად ყიდი" },
  wanted: { label: "ვეძებ", hint: "რაღაცას ეძებ და გინდა, მოგწერონ" },
};
const typeOrder: ListingType[] = ["free", "exchange", "sell", "wanted"];

interface ListingFormProps {
  action: (formData: FormData) => Promise<void>;
  settings: PlatformSettings;
  submitLabel: string;
  /** Step-by-step create flow with a photo step; omitted when editing. */
  createWithPhotos?: (formData: FormData) => Promise<{ ok: true; id: string } | { ok: false; message: string }>;
  /** Existing listing when editing. */
  listing?: Listing;
}

/**
 * Create/edit listing form. Shows only the listing types and categories that are
 * enabled in platform settings, and price fields only while payments are on.
 * Type-dependent fields are toggled with CSS :has(), so the form works without JavaScript.
 */
export function ListingForm({ action, settings, submitLabel, listing, createWithPhotos }: ListingFormProps) {
  const types = typeOrder.filter((type) => settings.enabledListingTypes.includes(type));
  const currentType = listing && types.includes(listing.type) ? listing.type : types[0];
  const priced = settings.paymentsEnabled;
  const categoryOptions = visibleCategories(settings);

  const stepType = (
    <>
      <fieldset className="sm:col-span-2">
        <legend className={labelClass}>რა გინდა?</legend>
        <div className={`grid gap-3 ${types.length > 2 ? "sm:grid-cols-4" : "sm:grid-cols-2"}`}>
          {types.map((type) => (
            <label key={type} className="relative flex cursor-pointer flex-col gap-1 rounded-[var(--radius-media)] bg-paper p-4 ring-1 ring-line transition hover:ring-line-strong has-[:checked]:bg-saperavi-tint has-[:checked]:ring-2 has-[:checked]:ring-saperavi has-[:focus-visible]:outline has-[:focus-visible]:outline-2">
              <input type="radio" name="type" value={type} defaultChecked={type === currentType} required className="sr-only" />
              <span className="text-[15px] font-semibold text-ink">{typeOptions[type].label}</span>
              <span className="text-[12.5px] leading-snug text-slate">{typeOptions[type].hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="sm:col-span-2"><span className={labelClass}>კატეგორია</span>
        <Select className={inputClass} name="category" required defaultValue={listing?.category ?? ""}>
          <option value="" disabled>აირჩიე კატეგორია</option>
          {categoryOptions.map(({ slug }) => <option key={slug} value={slug}>{t.categories[slug]}</option>)}
        </Select>
      </label>
    </>
  );

  const stepDetails = (
    <>
      <label className="sm:col-span-2"><span className={labelClass}>სათაური</span>
        <input className={inputClass} name="title" minLength={5} maxLength={120} required defaultValue={listing?.title} placeholder="მაგ.: საბავშვო ეტლი, კარგ მდგომარეობაში" />
      </label>
      <label className="sm:col-span-2"><span className={labelClass}>აღწერა</span>
        <textarea className={`${inputClass} h-32 py-2`} name="description" maxLength={5000} defaultValue={listing?.description ?? ""} placeholder="მდგომარეობა, ზომა, სად და როდის შეიძლება წაღება" />
      </label>
      <label><span className={labelClass}>მდგომარეობა</span>
        <Select className={inputClass} name="condition" defaultValue={listing?.condition ?? ""}>
          <option value="">არ არის მითითებული</option>
          <option value="new">ახალი</option>
          <option value="like-new">როგორც ახალი</option>
          <option value="used">მეორადი</option>
        </Select>
      </label>
      {types.includes("exchange") && (
        <label className="hidden sm:col-span-2 group-has-[input[name=type][value=exchange]:checked]/form:block">
          <span className={labelClass}>რაში გაცვლი?</span>
          <input className={inputClass} name="exchangeFor" maxLength={300} defaultValue={listing?.exchangeFor ?? ""} placeholder="მაგ.: სამზარეულოს ნივთებში ან წიგნებში" />
          <span className="mt-1 block text-[12px] text-muted">გაცვლის განცხადებისთვის სავალდებულოა.</span>
        </label>
      )}
      {priced && (
        <div className="grid gap-5 sm:col-span-2 sm:grid-cols-2 group-has-[input[name=type][value=free]:checked]/form:hidden">
          <label><span className={labelClass}>ფასი (₾)</span>
            <input className={inputClass} name="price" type="number" min="0" step="1" defaultValue={listing?.price ?? ""} placeholder="მაგ.: 250" />
          </label>
          <label><span className={labelClass}>ფასის ერთეული</span>
            <Select className={inputClass} name="priceUnit" defaultValue={listing?.priceUnit ?? "item"}>
              <option value="item">ერთეული</option>
              <option value="hour">საათი</option>
              <option value="visit">გამოძახება</option>
            </Select>
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="negotiable" defaultChecked={listing?.negotiable} className="size-4 accent-saperavi" />ფასი შეთანხმებით
          </label>
        </div>
      )}
    </>
  );

  const stepPlace = (
    <>
      <label><span className={labelClass}>ქალაქი</span>
        <Select className={inputClass} name="city" defaultValue={listing?.location.citySlug ?? "tbilisi"} required>
          {cities.map((city) => <option key={city.slug} value={city.slug}>{city.name}</option>)}
        </Select>
      </label>
      <div className="grid gap-3">
        <label><span className={labelClass}>უბანი</span>
          <Select className={inputClass} name="district" defaultValue={listing?.location.districtCustom ? "other" : (listing?.location.districtSlug ?? "")}>
            <option value="">არ არის მითითებული</option>
            {districts.map((district) => <option key={district.slug} value={district.slug}>{district.name}</option>)}
            <option value="other">სხვა — ჩავწერ თვითონ</option>
          </Select>
        </label>
        <label className="hidden group-has-[option[value=other]:checked]/form:block">
          <span className={labelClass}>შენი უბანი ან უბნის სახელი</span>
          <input className={inputClass} name="districtCustom" maxLength={60} defaultValue={listing?.location.districtCustom ?? ""} placeholder="მაგ.: ბარცხანა, ნიკეა, ძველი უბანი" />
        </label>
      </div>
      <LocationPicker initialLat={listing?.coordsEstimated ? null : listing?.lat} initialLng={listing?.coordsEstimated ? null : listing?.lng} initialCity={listing?.location.citySlug ?? "tbilisi"} />
    </>
  );

  return (
    <form action={action} className="group/form mt-8 grid max-w-3xl rounded-[var(--radius-card)] bg-paper p-5 ring-1 ring-line sm:p-8">
      {listing && <input type="hidden" name="listingId" value={listing.id} />}
      <ListingWizard
        submitLabel={submitLabel}
        createWithPhotos={createWithPhotos}
        aiEnabled={Boolean(createWithPhotos) && Boolean(process.env.GEMINI_API_KEY)}
        categoryNames={Object.fromEntries(categoryOptions.map(({ slug }) => [slug, t.categories[slug]]))}
        steps={[
          { short: "ტიპი", title: "რას აქვეყნებ?", lead: "აირჩიე, რისთვის დებ განცხადებას, და კატეგორია.", node: stepType },
          { short: "დეტალები", title: "აღწერე ნივთი", lead: "კარგი სათაური და აღწერა უფრო სწრაფად პოულობს მსურველს.", node: stepDetails },
          { short: "მდებარეობა", title: "სად არის ნივთი?", lead: "ზუსტი მისამართი არ ინახება. რუკაზე წერტილი დაახლოებით 100 მეტრით მრგვალდება.", node: stepPlace },
        ]}
      />
    </form>
  );
}
