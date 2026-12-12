/**
 * First name to greet a signed-in user with, or "" when there is no real name.
 * A profile name that is just the e-mail prefix, or looks like a username (digits, dots, underscores), is not a name.
 */
export function greetingName(fullName: string | null | undefined, email: string | null | undefined): string {
  const name = (fullName ?? "").trim().replace(/\s+/g, " ");
  if (!name) return "";
  const prefix = (email ?? "").split("@")[0]?.trim().toLowerCase() ?? "";
  if (prefix && name.toLowerCase() === prefix) return "";
  const first = name.split(" ")[0];
  if (/[\d_.@]/.test(first)) return "";
  return first.slice(0, 24);
}
