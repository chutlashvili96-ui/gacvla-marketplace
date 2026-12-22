import { initialOf } from "@/lib/initial";
import { parseAvatar } from "@/lib/avatar-art";
import { AvatarArt } from "@/components/ui/AvatarArt";

/** Profile picture: built-in cartoon avatar, uploaded photo, or the first letter of the name. */
export function Avatar({ name, url, className = "size-16 text-[1.6rem]" }: { name: string; url?: string | null; className?: string }) {
  const art = parseAvatar(url);
  if (art) return <AvatarArt config={art} className={className} />;
  if (url && /^https?:\/\//.test(url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={`${className} shrink-0 rounded-full bg-mist object-cover`} loading="lazy" />;
  }
  return <span className={`${className} grid shrink-0 place-items-center rounded-full bg-saperavi-tint font-bold text-saperavi`} aria-hidden="true">{initialOf(name)}</span>;
}
