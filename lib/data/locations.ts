import type { City, District, Region } from "@/lib/types";

/**
 * Administrative geography of Georgia. Launch focus is Tbilisi, but every
 * listing references a city (and optionally a district), so other cities
 * only need rows here — and later in the `cities` / `districts` tables.
 */
export const regions: Region[] = [
  { slug: "tbilisi", name: "თბილისი" },
  { slug: "adjara", name: "აჭარა" },
  { slug: "imereti", name: "იმერეთი" },
  { slug: "kakheti", name: "კახეთი" },
  { slug: "kvemo-kartli", name: "ქვემო ქართლი" },
  { slug: "shida-kartli", name: "შიდა ქართლი" },
  { slug: "samegrelo", name: "სამეგრელო-ზემო სვანეთი" },
  { slug: "samtskhe-javakheti", name: "სამცხე-ჯავახეთი" },
  { slug: "mtskheta-mtianeti", name: "მცხეთა-მთიანეთი" },
  { slug: "guria", name: "გურია" },
  { slug: "racha", name: "რაჭა-ლეჩხუმი და ქვემო სვანეთი" },
];

export const cities: City[] = [
  { slug: "tbilisi", name: "თბილისი", regionSlug: "tbilisi" },
  { slug: "batumi", name: "ბათუმი", regionSlug: "adjara" },
  { slug: "kutaisi", name: "ქუთაისი", regionSlug: "imereti" },
  { slug: "rustavi", name: "რუსთავი", regionSlug: "kvemo-kartli" },
  { slug: "zugdidi", name: "ზუგდიდი", regionSlug: "samegrelo" },
  { slug: "gori", name: "გორი", regionSlug: "shida-kartli" },
  { slug: "poti", name: "ფოთი", regionSlug: "samegrelo" },
  { slug: "telavi", name: "თელავი", regionSlug: "kakheti" },
  { slug: "akhaltsikhe", name: "ახალციხე", regionSlug: "samtskhe-javakheti" },
  { slug: "mtskheta", name: "მცხეთა", regionSlug: "mtskheta-mtianeti" },
  { slug: "ozurgeti", name: "ოზურგეთი", regionSlug: "guria" },
  { slug: "ambrolauri", name: "ამბროლაური", regionSlug: "racha" },
];

export const districts: District[] = [
  { slug: "vake", name: "ვაკე", citySlug: "tbilisi" },
  { slug: "saburtalo", name: "საბურთალო", citySlug: "tbilisi" },
  { slug: "mtatsminda", name: "მთაწმინდა", citySlug: "tbilisi" },
  { slug: "didube", name: "დიდუბე", citySlug: "tbilisi" },
  { slug: "chughureti", name: "ჩუღურეთი", citySlug: "tbilisi" },
  { slug: "nadzaladevi", name: "ნაძალადევი", citySlug: "tbilisi" },
  { slug: "gldani", name: "გლდანი", citySlug: "tbilisi" },
  { slug: "isani", name: "ისანი", citySlug: "tbilisi" },
  { slug: "samgori", name: "სამგორი", citySlug: "tbilisi" },
  { slug: "krtsanisi", name: "კრწანისი", citySlug: "tbilisi" },
];

const cityMap = new Map(cities.map((c) => [c.slug, c]));
const districtMap = new Map(districts.map((d) => [d.slug, d]));

export const getCity = (slug: string) => cityMap.get(slug);
export const getDistrict = (slug: string) => districtMap.get(slug);

export const districtsOf = (citySlug: string) =>
  districts.filter((d) => d.citySlug === citySlug);

/** "თბილისი, ვაკე" or just "ბათუმი". */
export function formatLocation(citySlug: string, districtSlug?: string, districtCustom?: string) {
  const city = getCity(citySlug)?.name ?? "";
  const district = (districtSlug ? getDistrict(districtSlug)?.name : undefined) ?? (districtCustom || undefined);
  return district ? `${city}, ${district}` : city;
}
