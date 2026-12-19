"use client";

import clsx from "clsx";
import { Check, ChevronDown } from "lucide-react";
import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

interface Opt { value: string; label: string; disabled: boolean }

function parseOptions(children: ReactNode): Opt[] {
  const out: Opt[] = [];
  Children.toArray(children).forEach((c) => {
    if (!isValidElement(c) || c.type !== "option") return;
    const p = (c as ReactElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>).props;
    const label = Children.toArray(p.children).join("");
    out.push({ value: p.value === undefined ? label : String(p.value), label, disabled: Boolean(p.disabled) });
  });
  return out;
}

interface SelectProps {
  name: string;
  children: ReactNode;
  defaultValue?: string;
  required?: boolean;
  id?: string;
  /** Classes for the visible button. Defaults to the standard form-field look. */
  className?: string;
  /** Classes added to the dropdown panel (e.g. a minimum width). */
  panelClassName?: string;
  /** Hide the built-in chevron when the host draws its own. */
  hideChevron?: boolean;
  "aria-label"?: string;
}

const fieldClass =
  "h-11 w-full rounded-[var(--radius-control)] bg-paper px-3 text-left text-sm text-ink ring-1 ring-line hover:ring-line-strong";

/**
 * A custom dropdown that behaves like a native select: it still renders a real
 * (visually hidden) <select>, so form submission, `required` validation, form
 * `change` listeners and `option:checked` CSS keep working unchanged.
 */
export function Select({ name, children, defaultValue = "", required, id, className, panelClassName, hideChevron, ...rest }: SelectProps) {
  const options = useMemo(() => parseOptions(children), [children]);
  const uid = useId();
  const nativeRef = useRef<HTMLSelectElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const current = options.find((o) => o.value === value);
  const placeholder = !current || (current.value === "" && current.disabled);

  useEffect(() => {
    if (!open) return;
    const close = (e: globalThis.MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !panelRef.current?.contains(t)) setOpen(false);
    };
    // The panel is drawn in <body> so no parent (map, card, overflow) can hide it.
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom - 16;
      const above = r.top - 16;
      const up = below < 200 && above > below;
      const maxHeight = Math.max(120, Math.min(256, up ? above : below));
      setPos({
        position: "fixed",
        left: Math.max(8, Math.min(r.left, window.innerWidth - 8 - Math.max(r.width, 160))),
        minWidth: r.width,
        maxHeight,
        ...(up ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }),
      });
    };
    place();
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  function choose(v: string) {
    setValue(v);
    setOpen(false);
    const el = nativeRef.current;
    if (el) {
      el.value = v;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function openList() {
    const i = options.findIndex((o) => o.value === value);
    setActive(i >= 0 ? i : Math.max(0, options.findIndex((o) => !o.disabled)));
    setOpen(true);
  }

  function move(dir: 1 | -1) {
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i].disabled) { setActive(i); return; }
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) openList(); else move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) openList();
      else if (options[active] && !options[active].disabled) choose(options[active].value);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const k = e.key.toLowerCase();
      const i = options.findIndex((o, idx) => idx !== active && !o.disabled && o.label.toLowerCase().startsWith(k));
      if (i >= 0) { if (!open) openList(); setActive(i); }
    }
  }

  const stop = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };

  return (
    <div ref={rootRef} className="relative h-full w-full">
      <button
        ref={btnRef}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-label={rest["aria-label"]}
        onClick={(e) => { e.preventDefault(); if (open) setOpen(false); else openList(); }}
        onKeyDown={onKeyDown}
        className={clsx(
          "relative flex cursor-pointer items-center gap-2 text-left outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-saperavi",
          !hideChevron && "pr-9",
          className ?? fieldClass,
          open && "ring-2 ring-saperavi",
        )}
      >
        <span className={clsx("min-w-0 flex-1 truncate", placeholder && "text-muted")}>{current?.label || "—"}</span>
        {!hideChevron && (
          <ChevronDown className={clsx("pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
        )}
      </button>

      <select
        ref={nativeRef}
        name={name}
        required={required}
        defaultValue={defaultValue}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => setValue(e.target.value)}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
      >
        {children}
      </select>

      {open && pos && createPortal(
        <div
          ref={panelRef}
          style={pos}
          id={`${uid}-list`}
          role="listbox"
          onMouseDown={(e) => e.preventDefault()}
          className={clsx(
            "glass-panel z-[2000] w-max max-w-[min(22rem,85vw)] overflow-y-auto rounded-[22px] p-1.5",
            panelClassName,
          )}
        >
          {options.map((o, i) => (
            <div
              key={`${o.value}-${i}`}
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled}
              onClick={(e) => { stop(e); if (!o.disabled) choose(o.value); }}
              onMouseEnter={() => !o.disabled && setActive(i)}
              className={clsx(
                "flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-[14px]",
                o.disabled ? "cursor-default text-muted" : i === active ? "bg-white/70 text-ink shadow-[inset_0_1px_1px_rgb(255_255_255),0_4px_12px_-6px_rgb(16_27_25/0.25)]" : "text-ink-soft",
                o.value === value && !o.disabled && "font-semibold text-ink",
              )}
            >
              <span className="min-w-0 truncate">{o.label}</span>
              {o.value === value && !o.disabled && <Check className="size-4 shrink-0 text-saperavi" aria-hidden="true" />}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
