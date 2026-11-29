/**
 * First letter for avatar circles. Latin letters are capitalised; Georgian is
 * left as is — toUpperCase() would turn Mkhedruli into Mtavruli capitals.
 */
export function initialOf(name: string) {
  const ch = name.trim().charAt(0);
  return /[a-z]/.test(ch) ? ch.toUpperCase() : ch;
}
