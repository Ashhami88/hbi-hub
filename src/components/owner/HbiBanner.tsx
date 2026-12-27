"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, ChevronRight, Radar, Wrench } from "lucide-react";

/**
 * HBI's own banner at the bottom of Owner Home. Only real HBI features, linked to real screens.
 * Agent spotlight cards will join it later, only for agents who opt in and whose license HBI checked.
 */
const items = [
  { Icon: Wrench, title: "Need a repair?", text: "Send a request in three steps and track it live.", href: "/owner/request", cta: "Request" },
  { Icon: Building2, title: "The HBI Network", text: "Browse HBI's pros and see who works near your property.", href: "/owner/network", cta: "Browse" },
  { Icon: Radar, title: "Market Radar", text: "Verified Baltimore developments near your properties.", href: "/owner/properties/radar", cta: "Open" },
];

export function HbiBanner() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 7000);
    return () => clearInterval(t);
  }, []);
  const { Icon, title, text, href, cta } = items[i];
  return (
    <section aria-label="From HBI" className="flex flex-col gap-2 rounded-2xl border border-accent/60 bg-gradient-to-r from-accent/15 via-surface to-surface p-3.5 shadow-[0_0_16px_color-mix(in_srgb,var(--accent)_22%,transparent)]">
      <span className="text-[10px] font-bold tracking-[1.4px] text-text-3">FROM HBI</span>
      <Link href={href} className="flex items-center gap-3">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/15">
          <Icon size={22} className="text-accent" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-extrabold">{title}</span>
          <span className="text-[13px] leading-snug text-text-2">{text}</span>
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-[13px] font-extrabold text-accent">
          {cta} <ChevronRight aria-hidden size={16} />
        </span>
      </Link>
      <div className="flex justify-center gap-1.5" role="tablist" aria-label="Banner messages">
        {items.map((it, n) => (
          <button
            key={it.title}
            type="button"
            role="tab"
            aria-selected={n === i}
            aria-label={it.title}
            onClick={() => setI(n)}
            className={`h-1.5 rounded-full ${n === i ? "w-5 bg-accent" : "w-1.5 bg-text-3/50"}`}
          />
        ))}
      </div>
    </section>
  );
}
