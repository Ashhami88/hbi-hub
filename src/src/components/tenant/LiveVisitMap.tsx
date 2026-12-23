"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { refreshTenantTrip } from "@/app/tenant/actions";
import type { TenantTrip } from "@/lib/trips";

const lastSeen = (time: string | null) => {
  if (!time) return null;
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(time)) / 60_000));
  return minutes < 1 ? "just now" : `${minutes} min ago`;
};

function relativeProPoint(trip: TenantTrip) {
  if (trip.lat == null || trip.lng == null) return null;
  const homeLat = trip.home_lat ?? trip.lat;
  const homeLng = trip.home_lng ?? trip.lng;
  const dx = trip.lng - homeLng;
  const dy = trip.lat - homeLat;
  const span = Math.max(Math.abs(dx), Math.abs(dy), 0.0005);
  return {
    x: Math.max(12, Math.min(88, 50 + (dx / span) * 30)),
    y: Math.max(18, Math.min(76, 68 - (dy / span) * 30)),
  };
}

/** Tenant view of the current pro location. The database authorizes every refresh. */
export function LiveVisitMap({
  jobId,
  proName,
  jobTitle,
  initialTrip,
}: {
  jobId: string;
  proName: string;
  jobTitle: string;
  initialTrip: TenantTrip | null;
}) {
  const [trip, setTrip] = useState(initialTrip);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const state = await refreshTenantTrip(jobId);
      if (active) {
        setTrip(state.trip);
        if (state.finished) router.refresh();
      }
    };
    const timer = window.setInterval(refresh, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [jobId, router]);

  const seen = lastSeen(trip?.recorded_at ?? null);
  const proPoint = trip ? relativeProPoint(trip) : null;
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3.5">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-extrabold">
          {trip?.eta_minutes
            ? `Arriving in about ${trip.eta_minutes} min`
            : trip
              ? `${proName} is on the way`
              : "Visit tracking"}
        </span>
        <span className="text-xs text-text-2">
          {trip?.job_title || jobTitle}
          {trip
            ? seen
              ? ` · Location last seen ${seen}`
              : " · Waiting for their location"
            : " · The map appears when your pro starts the trip"}
        </span>
      </div>
      {proPoint ? (
        <div
          role="region"
          aria-label="Diagram showing your pro's location relative to home, not to scale"
          className="flex h-[190px] flex-col gap-2 rounded-xl border border-border bg-surface-2 p-3"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-text-2">
            <span>{proName}</span>
            <span>Home</span>
          </div>
          <svg
            viewBox="0 0 100 100"
            role="img"
            aria-label={`${proName}'s latest position relative to your home`}
            className="min-h-0 flex-1 text-text-3"
            preserveAspectRatio="none"
          >
            <path
              d={`M ${proPoint.x} ${proPoint.y} L 50 68`}
              stroke="currentColor"
              strokeWidth="0.7"
              strokeDasharray="2 2"
            />
            <circle cx={proPoint.x} cy={proPoint.y} r="4.5" fill="#2188ff" />
            <circle cx="50" cy="68" r="4.5" fill="#24a879" />
          </svg>
          <span className="text-[10px] text-text-2">Direction diagram · not to scale</span>
        </div>
      ) : (
        <p role="status" className="text-xs text-text-2">
          The map will appear when your pro shares their location.
        </p>
      )}
      <span className="text-xs text-text-2">
        Your pro&apos;s location is shared with you and HBI only until check-in.
      </span>
    </div>
  );
}
