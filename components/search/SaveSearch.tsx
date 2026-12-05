import { BellPlus } from "lucide-react";
import { saveSearch } from "@/app/account/searches/actions";
import { getCurrentUser } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/data/listings";

const notices: Record<string, string> = {
  "1": "ძიება შენახულია. ახალი შესაბამისი განცხადებისას გაცნობებთ ანგარიშში.",
  duplicate: "ეს ძიება უკვე შენახული გაქვს.",
  limit: "მაქსიმუმ 20 ძიების შენახვა შეიძლება. წაშალე ზედმეტი ანგარიშში.",
  empty: "შესანახად ჯერ მიუთითე სიტყვა ან ფილტრი.",
  error: "ძიება ვერ შეინახა. სცადე თავიდან.",
};

/** "Save this search" button under the filters; shows a result notice after saving. */
export async function SaveSearch({ params, back, status }: { params: SearchParams; back: string; status?: string }) {
  const user = await getCurrentUser();
  const hasFilter = Boolean(params.q || params.city || params.category || params.type);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {status && notices[status] && <p className="text-sm text-slate" role="status">{notices[status]}</p>}
      {hasFilter && user && (
        <form action={saveSearch}>
          <input type="hidden" name="q" value={params.q ?? ""} />
          <input type="hidden" name="city" value={params.city ?? ""} />
          <input type="hidden" name="category" value={params.category ?? ""} />
          <input type="hidden" name="type" value={params.type ?? ""} />
          <input type="hidden" name="back" value={back} />
          <button type="submit" className="inline-flex items-center gap-2 text-sm font-semibold text-ink underline underline-offset-4"><BellPlus className="size-4" aria-hidden="true" /> შეინახე ძიება და მომაწოდე ახალი განცხადებები</button>
        </form>
      )}
    </div>
  );
}
