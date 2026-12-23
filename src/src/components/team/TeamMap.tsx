/// <reference types="google.maps" />
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { pinColorVar, type Pin } from "@/config/map";

const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
/** Baltimore, for when there are no pins yet. */
const baltimore = { lat: 39.29, lng: -76.61 };

// Muted map colours for dark mode (Google's classic style rules; no Map ID needed).
const darkStyle: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#1f2328" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#9aa0a6" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1f2328" }] },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#33383e" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0f1a24" }],
  },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];
const lightStyle: google.maps.MapTypeStyle[] = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

let loading: Promise<void> | null = null;
function loadGoogle(): Promise<void> {
  if (typeof window !== "undefined" && window.google?.maps)
    return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const cb = "__hbiMapsReady";
    (window as unknown as Record<string, () => void>)[cb] = () => resolve();
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&callback=${cb}`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      reject(new Error("Google Maps did not load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

const isDark = () => document.documentElement.dataset.theme !== "light";
const cssColor = (v: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(v).trim() ||
  "#888";

const chipClass = {
  late: "bg-warn text-bg",
  active: "bg-accent text-bg",
  ok: "bg-good text-bg",
} as const;

/**
 * The Today map (spec: map of properties with coloured pins). Tapping a pin shows
 * a card with the name, a one-line status, a status chip and See all jobs.
 */
export function TeamMap({ pins }: { pins: Pin[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(!key);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (!key || !box.current) return;
    let map: google.maps.Map | null = null;
    let markers: google.maps.Marker[] = [];
    let watch: MutationObserver | null = null;
    let gone = false;

    const draw = () => {
      if (!map) return;
      map.setOptions({ styles: isDark() ? darkStyle : lightStyle });
      markers.forEach((m) => m.setMap(null));
      markers = pins.map((p) => {
        const m = new google.maps.Marker({
          map,
          position: { lat: p.lat, lng: p.lng },
          title: `${p.name}: ${p.chip}`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 11,
            fillColor: cssColor(pinColorVar[p.tone]),
            fillOpacity: 1,
            strokeColor: isDark() ? "#0b0d10" : "#ffffff",
            strokeWeight: 3,
          },
        });
        m.addListener("click", () => setPicked(p.id));
        return m;
      });
    };

    loadGoogle()
      .then(() => {
        if (gone || !box.current) return;
        map = new google.maps.Map(box.current, {
          center: baltimore,
          zoom: 11,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "cooperative",
          clickableIcons: false,
        });
        if (pins.length > 1) {
          const b = new google.maps.LatLngBounds();
          pins.forEach((p) => b.extend({ lat: p.lat, lng: p.lng }));
          map.fitBounds(b, 48);
        } else if (pins.length === 1)
          map.setCenter({ lat: pins[0].lat, lng: pins[0].lng });
        draw();
        watch = new MutationObserver(draw);
        watch.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"],
        });
      })
      .catch(() => !gone && setFailed(true));

    return () => {
      gone = true;
      watch?.disconnect();
      markers.forEach((m) => m.setMap(null));
    };
  }, [pins]);

  if (failed)
    return (
      <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-border bg-surface p-4 text-center">
        <span className="text-sm font-bold">The map couldn&apos;t load</span>
        <span className="text-xs text-text-2">
          {key
            ? "Check the internet connection, or that the Google Maps key allows this web address."
            : "Add HBI's Google Maps key to show the property pins."}
        </span>
      </div>
    );

  const pin = pins.find((p) => p.id === picked);
  return (
    <div className="flex flex-col gap-2">
      <div
        ref={box}
        role="region"
        aria-label={`Map of ${pins.length} ${pins.length === 1 ? "property" : "properties"}`}
        className="h-[220px] overflow-hidden rounded-2xl border border-border bg-surface lg:h-[280px]"
      />
      <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-text-2">
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-full bg-good" /> On track
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-full bg-warn" /> Late or on hold
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-full bg-accent" /> Active job
        </span>
      </div>
      {/* Also a plain list, so every pin can be reached without the map (screen readers, keyboard). */}
      <ul className="sr-only">
        {pins.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => setPicked(p.id)}>
              {p.name}: {p.chip}. {p.line}
            </button>
          </li>
        ))}
      </ul>
      {pin && (
        <div
          role="status"
          className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-3.5"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-bold">{pin.name}</span>
              <span className="text-xs text-text-2">{pin.area}</span>
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${chipClass[pin.tone]}`}
            >
              {pin.chip}
            </span>
          </div>
          <span className="text-[13px]">{pin.line}</span>
          <div className="flex items-center justify-between gap-2">
            <Link href="/team/jobs" className="text-sm font-bold text-accent">
              See all jobs →
            </Link>
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="text-xs font-semibold text-text-2"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
