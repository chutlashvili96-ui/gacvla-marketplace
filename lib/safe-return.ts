/** Only same-site listing or chat pages are valid places to come back to. */
export function safeReturnTo(value: FormDataEntryValue | null, fallback: string) {
  const v = String(value ?? "");
  return /^\/(listing|messages|u)\/[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v) ? v : fallback;
}
