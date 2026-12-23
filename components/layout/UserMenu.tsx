"use client";

import Link from "next/link";
import { BellRing, ChevronDown, Heart, LogOut, MessageCircle, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { signOut } from "@/app/auth/actions";
import { routes } from "@/lib/routes";
import { Avatar } from "@/components/ui/Avatar";

interface UserMenuProps {
  name: string;
  avatarUrl?: string | null;
  email: string;
  isAdmin: boolean;
  unread?: number;
  alerts?: number;
  adminLabel: string;
  labels: { account: string; favorites: string; logout: string; admin: string };
}

export function UserMenu({ name, avatarUrl, email, isAdmin, unread = 0, alerts = 0, adminLabel, labels }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const item =
    "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[14px] font-medium text-ink-soft transition-colors hover:bg-white/65 hover:text-ink hover:shadow-[inset_0_1px_1px_rgb(255_255_255)]";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 rounded-full pl-1 pr-1 transition-colors hover:bg-mist sm:pr-2.5"
      >
        <span className="relative grid size-8 place-items-center rounded-full">
          <Avatar name={name || email} url={avatarUrl} className="size-8 text-[14px]" />
          {unread + alerts > 0 && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-sell ring-2 ring-paper" aria-label={`${unread + alerts} ახალი`} />}
        </span>
        <span className="hidden max-w-[9rem] truncate text-[14px] font-semibold text-ink sm:block">{name}</span>
        <ChevronDown className="hidden size-4 text-muted sm:block" aria-hidden="true" />
      </button>

      <div
        id={menuId}
        role="menu"
        hidden={!open}
        className="glass-panel absolute right-0 top-full z-40 mt-2 w-64 rounded-[24px] p-1.5"
        style={{ ["--glass" as string]: "217 210 255" }}
      >
        <div className="border-b border-white/60 px-3 pb-2.5 pt-2">
          <div className="flex items-center gap-2">
            <p className="min-w-0 truncate text-[14px] font-semibold text-ink">{name}</p>
            {isAdmin && (
              <span className="shrink-0 rounded-full bg-saperavi-tint px-2 py-0.5 text-[10px] font-bold text-saperavi">
                {adminLabel}
              </span>
            )}
          </div>
          <p className="truncate text-[12.5px] text-muted">{email}</p>
        </div>
        <div className="pt-1.5">
          <Link role="menuitem" href={routes.account} onClick={() => setOpen(false)} className={item}>
            <UserRound className="size-[18px]" aria-hidden="true" />
            {labels.account}
          </Link>
          {isAdmin && (
            <Link role="menuitem" href={routes.admin} onClick={() => setOpen(false)} className={item}>
              <ShieldCheck className="size-[18px]" aria-hidden="true" />
              {labels.admin}
            </Link>
          )}
          <Link role="menuitem" href={routes.favorites} onClick={() => setOpen(false)} className={item}>
            <Heart className="size-[18px]" aria-hidden="true" />
            {labels.favorites}
          </Link>
          <Link role="menuitem" href="/messages" onClick={() => setOpen(false)} className={item}>
            <MessageCircle className="size-[18px]" aria-hidden="true" />
            მიმოწერები
            {unread > 0 && <span className="ml-auto rounded-full bg-saperavi px-2 py-0.5 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
          </Link>
          <Link role="menuitem" href="/account/searches" onClick={() => setOpen(false)} className={item}>
            <BellRing className="size-[18px]" aria-hidden="true" />
            შენახული ძიებები
            {alerts > 0 && <span className="ml-auto rounded-full bg-saperavi px-2 py-0.5 text-[11px] font-bold text-white">{alerts > 99 ? "99+" : alerts}</span>}
          </Link>
          <form action={signOut}>
            <button role="menuitem" type="submit" className={`${item} text-sell hover:text-sell`}>
              <LogOut className="size-[18px]" aria-hidden="true" />
              {labels.logout}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
