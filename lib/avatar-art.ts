/** Built-in cartoon avatars. A profile's avatar_url holds either a photo URL or a code like "avatar:v1:b3.s1.h2.c0.e1.m0.a1.t4". */
export const AVATAR_PREFIX = "avatar:v1:";

export const AVATAR_PARTS = {
  b: { label: "ფონი", colors: ["#DCEBFF", "#FFE9B8", "#E4DAFF", "#D3F3E3", "#FFD9DF", "#D9F1F5", "#FFE0C7", "#E8E8EE"] },
  s: { label: "კანი", colors: ["#FFE0C2", "#F6C9A0", "#E1A877", "#B97D52", "#8A5A3A", "#5E3B26"] },
  h: { label: "თმა", count: 6, names: ["უთმო", "მოკლე", "გრძელი", "კულული", "ბუნი", "ეკლიანი"] },
  c: { label: "თმის ფერი", colors: ["#2B2118", "#6B4423", "#B5742E", "#E3B65B", "#C4452F", "#8F96A3"] },
  e: { label: "თვალები", count: 4, names: ["მრგვალი", "მხიარული", "დიდი", "ძილიანი"] },
  m: { label: "პირი", count: 4, names: ["ღიმილი", "დიდი ღიმილი", "გაკვირვება", "მშვიდი"] },
  a: { label: "აქსესუარი", count: 4, names: ["არაფერი", "სათვალე", "მზის სათვალე", "თავსაკრავი"] },
  t: { label: "მაისური", colors: ["#2563EB", "#E5484D", "#10B981", "#F59E0B", "#8B5CF6", "#1F2937"] },
} as const;

export type AvatarKey = keyof typeof AVATAR_PARTS;
export type AvatarConfig = Record<AvatarKey, number>;
export const AVATAR_KEYS = Object.keys(AVATAR_PARTS) as AvatarKey[];

export function partSize(key: AvatarKey): number {
  const p = AVATAR_PARTS[key];
  return "colors" in p ? p.colors.length : p.count;
}

export const defaultAvatar: AvatarConfig = { b: 0, s: 1, h: 1, c: 1, e: 0, m: 0, a: 0, t: 0 };

export function encodeAvatar(cfg: AvatarConfig): string {
  return AVATAR_PREFIX + AVATAR_KEYS.map((k) => `${k}${cfg[k]}`).join(".");
}

/** Strict parser: returns null unless every part is present and in range. */
export function parseAvatar(value: string | null | undefined): AvatarConfig | null {
  if (!value || !value.startsWith(AVATAR_PREFIX)) return null;
  const parts = value.slice(AVATAR_PREFIX.length).split(".");
  if (parts.length !== AVATAR_KEYS.length) return null;
  const out = {} as AvatarConfig;
  for (const key of AVATAR_KEYS) {
    const m = parts.find((p) => p[0] === key)?.match(/^[a-z](\d{1,2})$/);
    if (!m) return null;
    const n = Number(m[1]);
    if (n >= partSize(key)) return null;
    out[key] = n;
  }
  return out;
}
