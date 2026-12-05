"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

/** Read-only map with a circle around the approximate location of a listing. */
export function ListingMap({ lat, lng }: { lat: number; lng: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const L = (await import("leaflet")).default;
      if (disposed || !el.current) return;
      const map = L.map(el.current, { scrollWheelZoom: false, dragging: true }).setView([lat, lng], 14);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      L.circle([lat, lng], { radius: 250, color: "#7a1f3d", weight: 2, fillColor: "#7a1f3d", fillOpacity: 0.18 }).addTo(map);
      setTimeout(() => map.invalidateSize(), 200);
      cleanup = () => map.remove();
    })();
    return () => { disposed = true; cleanup(); };
  }, [lat, lng]);
  return <div ref={el} className="h-56 w-full overflow-hidden rounded-xl ring-1 ring-line" role="img" aria-label="განცხადების დაახლოებითი ადგილმდებარეობა რუკაზე" />;
}
