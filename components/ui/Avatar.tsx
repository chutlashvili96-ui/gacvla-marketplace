import { initialOf } from "@/lib/initial";

/** Profile picture, or the first letter of the name when there is none. */
export function Avatar({ name, url, className = "size-16 text-[1.6rem]" }: { name: string; url?: string | null; className?: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={`${className} shrink-0 rounded-full bg-mist object-cover`} loading="lazy" />;
  }
  return <span className={`${className} grid shrink-0 place-items-center rounded-full bg-saperavi-tint font-bold text-saperavi`} aria-hidden="true">{initialOf(name)}</span>;
}
