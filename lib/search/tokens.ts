/**
 * Turns a search phrase into match fragments that survive Georgian word endings:
 * "ეტლს", "ეტლები" and "ეტლი" all become "ეტლ", so one fragment finds every form.
 */
const georgian = /[Ⴀ-ჿ]/;
// Longest first. Case endings and the plural; a word is only shortened if at least 3 letters remain.
const suffixes = [
  "ებისა", "ებიდან", "ებთან", "ებით", "ებში", "ებზე", "ებს", "ების", "ები", "ებ",
  "ისთვის", "იდან", "ისგან", "თან", "ზე", "ში", "ით", "ის", "მა", "ს", "ი", "მ", "ა", "ო", "ე", "უ",
];

export function stemWord(word: string): string {
  if (!georgian.test(word) || word.length < 4) return word;
  for (const suffix of suffixes) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) return word.slice(0, -suffix.length);
  }
  return word;
}

/** Up to 6 distinct, lower-cased fragments; characters that mean something to LIKE / filters are removed. */
export function searchTokens(query: string): string[] {
  const cleaned = query.toLowerCase().replace(/[,()%*\\:"'_]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!cleaned) return [];
  return [...new Set(cleaned.split(" ").map(stemWord).filter((t) => t.length >= 2))].slice(0, 6);
}
