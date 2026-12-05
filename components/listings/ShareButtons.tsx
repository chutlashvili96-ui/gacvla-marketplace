import { siteUrl } from "@/lib/site-url";
import { CopyLinkButton } from "./CopyLinkButton";

/** Share links (WhatsApp, Facebook, Telegram) plus a copy-link button. */
export function ShareButtons({ title, path }: { title: string; path: string }) {
  const url = `${siteUrl()}${path}`;
  const text = encodeURIComponent(`${title} — გაცვლა-გამოცვლა`);
  const u = encodeURIComponent(url);
  const link = "rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink ring-1 ring-line-strong hover:bg-mist";
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="გაზიარება">
      <span className="text-[13px] font-semibold text-slate">გაზიარება:</span>
      <a className={link} href={`https://wa.me/?text=${text}%20${u}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a className={link} href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <a className={link} href={`https://t.me/share/url?url=${u}&text=${text}`} target="_blank" rel="noopener noreferrer">Telegram</a>
      <CopyLinkButton url={url} className={link} />
    </div>
  );
}
