"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { cityCenters } from "@/lib/geo";

interface Props {
  initialLat?: number | null;
  initialLng?: number | null;
  initialCity: string;
}

/**
 * Map for choosing where an item is. Click or drag the pin; the form fields "lat" and "lng"
 * are filled in. The database rounds the point to ~100 m, so the exact address is never stored.
 */
export function LocationPicker({ initialLat, initialLng, initialCity }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(
    initialLat != null && initialLng != null ? { lat: initialLat, lng: initialLng } : null,
  );
  const [note, setNote] = useState("");
  const apiRef = useRef<{ set: (lat: number, lng: number, zoom?: number) => void; clear: () => void } | null>(null);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const L = (await import("leaflet")).default;
      if (disposed || !mapEl.current) return;
      const start = initialLat != null && initialLng != null ? { lat: initialLat, lng: initialLng } : cityCenters[initialCity] ?? cityCenters.tbilisi;
      const map = L.map(mapEl.current, { scrollWheelZoom: false }).setView([start.lat, start.lng], initialLat != null ? 15 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      const icon = L.divIcon({ className: "", html: '<div style="width:22px;height:22px;border-radius:50%;background:#7a1f3d;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.5)"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
      let marker: import("leaflet").Marker | null = null;
      const place = (lat: number, lng: number) => {
        if (!marker) {
          marker = L.marker([lat, lng], { icon, draggable: true }).addTo(map);
          marker.on("dragend", () => { const p = marker!.getLatLng(); setPoint({ lat: p.lat, lng: p.lng }); });
        } else marker.setLatLng([lat, lng]);
        setPoint({ lat, lng });
      };
      if (initialLat != null && initialLng != null) place(initialLat, initialLng);
      map.on("click", (e: import("leaflet").LeafletMouseEvent) => place(e.latlng.lat, e.latlng.lng));
      apiRef.current = {
        set: (lat, lng, zoom = 16) => { place(lat, lng); map.setView([lat, lng], zoom); },
        clear: () => { if (marker) { marker.remove(); marker = null; } setPoint(null); },
      };
      // Follow the city selector of the form.
      const select = mapEl.current.closest("form")?.querySelector<HTMLSelectElement>("select[name=city]");
      const onCity = () => { const c = cityCenters[select?.value ?? ""]; if (c && !marker) map.setView([c.lat, c.lng], 12); };
      select?.addEventListener("change", onCity);
      setTimeout(() => map.invalidateSize(), 200);
      cleanup = () => { select?.removeEventListener("change", onCity); map.remove(); apiRef.current = null; };
    })();
    return () => { disposed = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useMyLocation() {
    setNote("");
    if (!navigator.geolocation) { setNote("ამ ბრაუზერს მდებარეობის განსაზღვრა არ შეუძლია."); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => apiRef.current?.set(pos.coords.latitude, pos.coords.longitude),
      () => setNote("მდებარეობაზე წვდომა არ მოგვცე. შეგიძლია რუკაზე მონიშნო."),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  return (
    <div className="sm:col-span-2">
      <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">ადგილმდებარეობა რუკაზე (არასავალდებულო)</span>
      <p className="mb-2 text-[12.5px] text-muted">მონიშნე დაახლოებითი ადგილი, რომ შენთან ახლოს მყოფმა ადამიანებმა განცხადება იპოვონ. ზუსტი მისამართი არ ინახება — წერტილი ~100 მეტრით მრგვალდება.</p>
      <div ref={mapEl} className="h-64 w-full overflow-hidden rounded-xl ring-1 ring-line sm:h-80" role="application" aria-label="რუკა ადგილმდებარეობის ასარჩევად" />
      <input type="hidden" name="lat" value={point ? point.lat.toFixed(5) : ""} />
      <input type="hidden" name="lng" value={point ? point.lng.toFixed(5) : ""} />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={useMyLocation} className="font-semibold text-ink underline underline-offset-4">ჩემი მდებარეობის გამოყენება</button>
        {point && <button type="button" onClick={() => apiRef.current?.clear()} className="font-semibold text-slate underline underline-offset-4">მონიშვნის მოხსნა</button>}
        <span className="text-xs text-muted" role="status">{point ? "ადგილი მონიშნულია ✓" : "ჯერ არ არის მონიშნული"}</span>
      </div>
      {note && <p className="mt-2 text-sm text-slate" role="status">{note}</p>}
    </div>
  );
}
