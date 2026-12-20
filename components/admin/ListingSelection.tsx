"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { buttonClasses } from "@/components/ui/Button";

/** Ticked rows belong to the delete form (not to the filter form around the table). */
export const DELETE_FORM_ID = "delete-listings";

const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="ids"][form="${DELETE_FORM_ID}"]`));

export function SelectRow({ id, number }: { id: string; number: number }) {
  return <input type="checkbox" name="ids" value={id} data-number={number} form={DELETE_FORM_ID} aria-label={`№ ${number} მონიშვნა`} className="size-4 accent-saperavi align-middle" />;
}

function useSelection() {
  const [selection, setSelection] = useState({ numbers: [] as string[], total: 0 });
  useEffect(() => {
    const read = () => {
      const all = boxes();
      setSelection({ numbers: all.filter((b) => b.checked).map((b) => b.dataset.number ?? ""), total: all.length });
    };
    read();
    document.addEventListener("change", read);
    return () => document.removeEventListener("change", read);
  }, []);
  return selection;
}

export function SelectAll() {
  const { numbers, total } = useSelection();
  return (
    <input
      type="checkbox"
      aria-label="ამ გვერდზე ყველას მონიშვნა"
      className="size-4 accent-saperavi align-middle"
      checked={total > 0 && numbers.length === total}
      ref={(box) => { if (box) box.indeterminate = numbers.length > 0 && numbers.length < total; }}
      onChange={(event) => {
        for (const box of boxes()) box.checked = event.target.checked;
        document.dispatchEvent(new Event("change"));
      }}
    />
  );
}

export function DeleteSelectedButton() {
  const { numbers } = useSelection();
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={!numbers.length || pending}
      className={`${buttonClasses({ variant: "secondary", size: "sm" })} glass-btn-red disabled:opacity-40`}
      onClick={(event) => {
        const list = numbers.slice(0, 10).join(", ") + (numbers.length > 10 ? " …" : "");
        const message = `სამუდამოდ წაიშლება ${numbers.length} განცხადება (№ ${list}).\n\nმასთან ერთად წაიშლება ფოტოები, მიმოწერა, გაცვლები, შეფასებები და საჩივრები. აღდგენა შეუძლებელია.\n\nგავაგრძელო?`;
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {pending ? "იშლება…" : `სამუდამოდ წაშლა${numbers.length ? ` (${numbers.length})` : ""}`}
    </button>
  );
}
