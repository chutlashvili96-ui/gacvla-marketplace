import { Flag } from "lucide-react";
import { reportContent } from "@/app/reports/actions";
import { Select } from "@/components/ui/Select";

const reasons: Array<[string, string]> = [
  ["prohibited", "აკრძალული ნივთი ან კატეგორია"],
  ["scam", "თაღლითობა ან საეჭვო შეთავაზება"],
  ["spam", "სპამი ან გამეორებული განცხადება"],
  ["wrong_category", "არასწორი კატეგორია ან აღწერა"],
  ["offensive", "შეურაცხმყოფელი შინაარსი"],
  ["other", "სხვა"],
];

const notices: Record<string, string> = {
  sent: "გმადლობთ! შეტყობინება მივიღეთ და შევამოწმებთ.",
  duplicate: "ეს უკვე შეგვატყობინე — მალე გადავხედავთ.",
  limit: "დღეში ძალიან ბევრი შეტყობინება გაგზავნე. სცადე ხვალ.",
  error: "შეტყობინება ვერ გაიგზავნა. სცადე თავიდან.",
  invalid: "აირჩიე მიზეზი და სცადე თავიდან.",
};

/** Collapsible "report" form. Pass exactly one of listingId / userId. */
export function ReportButton({ listingId, userId, returnTo, status }: { listingId?: string; userId?: string; returnTo: string; status?: string }) {
  const notice = status ? notices[status] : undefined;
  return (
    <div className="mt-4 text-sm">
      {notice && <p className="mb-2 rounded-lg bg-mist p-3 text-slate" role="status">{notice}</p>}
      <details className="group">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold text-slate hover:text-ink">
          <Flag className="size-4" aria-hidden="true" /> შეატყობინე
        </summary>
        <form action={reportContent} className="mt-3 grid gap-3 rounded-xl bg-paper p-4 ring-1 ring-line">
          {listingId && <input type="hidden" name="listingId" value={listingId} />}
          {userId && <input type="hidden" name="userId" value={userId} />}
          <input type="hidden" name="returnTo" value={returnTo} />
          <label className="grid gap-1.5"><span className="text-[13px] font-semibold text-ink-soft">რა პრობლემაა?</span>
            <Select name="reason" required defaultValue="" className="h-10 w-full rounded-[var(--radius-control)] bg-paper px-3 text-left text-sm text-ink ring-1 ring-line hover:ring-line-strong">
              <option value="" disabled>აირჩიე…</option>
              {reasons.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
          <label className="grid gap-1.5"><span className="text-[13px] font-semibold text-ink-soft">დეტალები (არასავალდებულო)</span>
            <textarea name="details" maxLength={1000} className="h-20 rounded-[var(--radius-control)] bg-paper p-2 text-sm ring-1 ring-line-strong" />
          </label>
          <button type="submit" className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-paper transition-colors hover:bg-graphite">გაგზავნა</button>
        </form>
      </details>
    </div>
  );
}
