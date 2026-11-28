import { ComingSoon } from "@/components/layout/ComingSoon";
import { defaultLocale, getDictionary } from "@/lib/i18n";

export default function NotFound() {
  const t = getDictionary(defaultLocale);
  return <ComingSoon title={t.notFound.title} body={t.notFound.body} />;
}
