/** Digits-only international number for wa.me / t.me links. Georgian local numbers get the 995 prefix. */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === 10 && digits.startsWith("0")) digits = `995${digits.slice(1)}`;
  else if (digits.length === 9 && digits.startsWith("5")) digits = `995${digits}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function whatsappLink(phone: string | null | undefined, text?: string): string | null {
  const n = normalizePhone(phone);
  if (!n) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function telegramLink(username: string | null | undefined, phone: string | null | undefined): string | null {
  if (username && /^[A-Za-z0-9_]{5,32}$/.test(username)) return `https://t.me/${username}`;
  const n = normalizePhone(phone);
  return n ? `https://t.me/+${n}` : null;
}
