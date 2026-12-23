"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Navigation } from "lucide-react";
import { sendTripSpot, startTrip } from "@/app/pro/actions";
import { clock } from "@/config/repairs";

/** How often the phone's spot is sent while the page is open. */
const EVERY_MS = 30_000;

type Share =
  | { kind: "off" }
  | { kind: "asking" }
  | { kind: "on"; sentAt: string | null }
  | { kind: "blocked"; why: string };

/** Google Maps directions to the job. Opens the Maps app on a phone. */
export function navigateUrl(address: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

/**
 * On my way, location sharing and Navigate (spec 3.1: live ETA the tenant can see).
 * Sharing runs only while this page is open; a web page can't track in the background.
 * The database deletes the spot at check-in.
 */
export function OnMyWay({
  jobId,
  address,
  startedAt,
}: {
  jobId: string;
  address: string;
  startedAt: string | null;
}) {
  const [started, setStarted] = useState(startedAt);
  const [share, setShare] = useState<Share>({ kind: "off" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const watch = useRef<number | null>(null);
  const lastSent = useRef(0);

  const stopWatching = () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
  };

  const share_ = () => {
    if (!("geolocation" in navigator) || !window.isSecureContext) {
      setShare({
        kind: "blocked",
        why: "This phone can't share location on this web address. The tenant sees that you're on the way, without the map.",
      });
      return;
    }
    setShare({ kind: "asking" });
    stopWatching();
    lastSent.current = 0;
    watch.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastSent.current < EVERY_MS) return;
        lastSent.current = now;
        const r = await sendTripSpot(
          jobId,
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy ?? null,
        );
        if (r.error) {
          stopWatching();
          setShare({ kind: "blocked", why: r.error });
        } else setShare({ kind: "on", sentAt: new Date().toISOString() });
      },
      (e) => {
        stopWatching();
        setShare({
          kind: "blocked",
          why:
            e.code === e.PERMISSION_DENIED
              ? "Location is off for HBI Hub. The tenant sees that you're on the way, without the map. You can turn it on in your browser's settings."
              : "Couldn't find your location. Try again in a moment.",
        });
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
  };

  // Keep sharing after a reload if the trip already started.
  useEffect(() => {
    const t = startedAt ? setTimeout(share_, 0) : undefined;
    return () => {
      clearTimeout(t);
      stopWatching();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMyWay = () =>
    start(async () => {
      setError(null);
      const r = await startTrip(jobId);
      if (r.error) return setError(r.error);
      setStarted(new Date().toISOString());
      share_();
    });

  return (
    <div className="flex flex-col gap-2.5 rounded-[18px] border border-border bg-surface p-[18px]">
      {!started ? (
        <>
          <button
            type="button"
            disabled={pending}
            onClick={onMyWay}
            className="h-[50px] rounded-[14px] bg-accent text-base font-extrabold text-bg disabled:opacity-60"
          >
            {pending ? "Starting…" : "On my way"}
          </button>
          <span className="text-xs leading-snug text-text-2">
            Your phone will ask to share your location. It&apos;s shared with
            this job&apos;s tenant and HBI only, until you check in, then
            deleted.
          </span>
        </>
      ) : (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-bold">
            On the way since {clock(started)}
          </span>
          <span role="status" className="text-[13px] leading-snug text-text-2">
            {share.kind === "on"
              ? `Sharing your location${share.sentAt ? ` · last sent ${clock(share.sentAt)}` : ""}. Keep this page open while you drive; sharing pauses if you leave it.`
              : share.kind === "asking"
                ? "Finding your location…"
                : share.kind === "blocked"
                  ? share.why
                  : "Location sharing is paused."}
          </span>
          {(share.kind === "blocked" || share.kind === "off") && (
            <button
              type="button"
              onClick={share_}
              className="self-start text-sm font-bold text-accent"
            >
              Share my location
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {error}
        </p>
      )}
      <a
        href={navigateUrl(address)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-[44px] items-center justify-center gap-2 rounded-[14px] border border-border text-sm font-bold"
      >
        <Navigation aria-hidden="true" size={16} /> Navigate
      </a>
    </div>
  );
}
