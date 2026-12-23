"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, Volume2, VolumeX } from "lucide-react";
import { getUnreadNotificationCount } from "@/app/notifications/actions";

const refreshEvery = 20_000;

export function NotificationBellClient({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(initialCount);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const previousCount = useRef(initialCount);
  const audioContext = useRef<AudioContext | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await getUnreadNotificationCount();
      if (!active) return;
      setCount(next);
      if (next > previousCount.current && soundEnabled) playChime(audioContext.current);
      previousCount.current = next;
    };
    const timer = window.setInterval(() => void refresh(), refreshEvery);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [soundEnabled]);

  const toggleSound = async () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      return;
    }
    try {
      const Context = window.AudioContext;
      if (!Context) return;
      const context = audioContext.current ?? new Context();
      audioContext.current = context;
      await context.resume();
      setSoundEnabled(true);
    } catch {
      setSoundEnabled(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <Link
        href="/notifications"
        aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-border bg-surface"
      >
        <Bell aria-hidden="true" size={18} />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-warn px-1 text-[10px] font-extrabold text-bg">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
      <button
        type="button"
        onClick={() => void toggleSound()}
        aria-label={soundEnabled ? "Turn notification sound off" : "Turn notification sound on"}
        aria-pressed={soundEnabled}
        title={soundEnabled ? "Notification sound on" : "Notification sound off"}
        className="grid h-9 w-9 place-items-center rounded-full text-text-2 hover:bg-surface"
      >
        {soundEnabled ? <Volume2 aria-hidden="true" size={17} /> : <VolumeX aria-hidden="true" size={17} />}
      </button>
    </div>
  );
}

function playChime(context: AudioContext | null) {
  if (!context || context.state !== "running") return;
  const start = context.currentTime;
  for (const [offset, frequency] of [[0, 740], [0.14, 988]] as const) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.045, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.22);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.23);
  }
}
