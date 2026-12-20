"use client";

import { useEffect, useRef } from "react";

/**
 * Moving liquid-glass backdrop for the hero: soft colour blobs that morph and
 * drift, glass droplets floating over them, and one droplet that follows the
 * pointer with easing. Pure decoration (aria-hidden); static with reduced motion.
 */
export function LiquidBackdrop() {
  const rootRef = useRef<HTMLDivElement>(null);
  const followRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const orb = followRef.current;
    if (!root || !orb) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    const host = root.parentElement ?? root;

    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const tick = () => {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      orb.style.transform = `translate3d(${x - 110}px, ${y - 110}px, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    host.addEventListener("pointermove", onMove);
    return () => {
      host.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={rootRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="liquid-blob liquid-a" />
      <div className="liquid-blob liquid-b" />
      <div className="liquid-blob liquid-c" />
      <div className="liquid-blob liquid-d" />
      <div className="liquid-blob liquid-e" />
      <div className="glass-orb glass-orb-1" />
      <div className="glass-orb glass-orb-2" />
      <div className="glass-orb glass-orb-3" />
      <div ref={followRef} className="glass-orb glass-orb-follow" />
      {/* Fade the bottom into the page background */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#f5f5f2] to-transparent" />
    </div>
  );
}
