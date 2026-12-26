"use client";

import { useState } from "react";
import { ChevronDown, ExternalLink, MapPin, Radar, ShieldCheck, TrainFront, Store, Building } from "lucide-react";
import type { Insight, InsightCategory, InsightStatus, Metric } from "@/config/market-insights";
import { niceDate } from "@/lib/radar";

const box = "rounded-2xl border border-border bg-surface";

const tabs: { key: "all" | InsightCategory; label: string }[] = [
  { key: "all", label: "All" },
  { key: "development", label: "Developments" },
  { key: "infrastructure", label: "Transit & roads" },
  { key: "business", label: "Businesses" },
];

const catIcon = { development: Building, infrastructure: TrainFront, business: Store } as const;

/** Verified = the source confirms it happened or is open. Planned and Undecided are NOT built or settled. */
const statusStyle: Record<InsightStatus, { label: string; cls: string }> = {
  verified: { label: "Verified", cls: "bg-good/20 text-good-text" },
  planned: { label: "Planned · not built", cls: "bg-warn/20 text-warn" },
  undecided: { label: "Undecided", cls: "bg-warn/20 text-warn" },
};

function Card({ i, near, now }: { i: Insight; near: boolean; now: string }) {
  const [open, setOpen] = useState(false);
  const Icon = catIcon[i.category];
  const st = statusStyle[i.status];
  return (
    <section className={`${box} ${near ? "border-signal/70" : ""} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-4 text-left"
      >
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-signal/15">
          <Icon size={22} className="text-signal" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${st.cls}`}>{st.label}</span>
            {near && (
              <span className="flex items-center gap-1 rounded-full bg-signal/20 px-2 py-0.5 text-[10px] font-extrabold text-signal">
                <MapPin size={10} aria-hidden /> Same ZIP as your property
              </span>
            )}
          </span>
          <span className="text-[15px] leading-snug font-extrabold">{i.title}</span>
          <span className="text-[12px] text-text-2">
            {i.area} · {i.source.name}, {niceDate(i.published)}
          </span>
        </span>
        <ChevronDown aria-hidden size={20} className={`mt-1 shrink-0 text-accent transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="flex flex-col gap-3 border-t border-border p-4 pt-3">
          <p className="text-[13px] leading-relaxed text-text-2">{i.summary}</p>
          <div className="rounded-xl bg-bg/60 p-3 text-[12px] leading-snug text-text-2">
            <span className="font-extrabold text-text">Effect on your properties: </span>
            Not estimated. HBI has no sourced method to put a dollar figure on this yet, so none is shown.
          </div>
          <a
            href={i.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-[13px] font-bold text-accent"
          >
            Read the source <ExternalLink aria-hidden size={14} />
          </a>
          <span className="text-[11px] text-text-3">
            Published {niceDate(i.published)} · checked {niceDate(now)}
          </span>
        </div>
      )}
    </section>
  );
}

function MetricRow({ m }: { m: Metric }) {
  return (
    <div className={`${box} flex flex-col gap-1 p-3.5`}>
      <span className="text-[12px] text-text-2">{m.label} · {m.scope}</span>
      <span className="flex items-baseline gap-2">
        <span className="text-[22px] leading-none font-extrabold text-accent">{m.value}</span>
        <span className="text-[12px] font-bold">{m.change}</span>
      </span>
      <span className="text-[11px] leading-snug text-text-3">
        {m.period} ·{" "}
        <a href={m.source.url} target="_blank" rel="noopener noreferrer" className="underline decoration-accent/50">
          {m.source.name}
        </a>
        , published {niceDate(m.published)}
      </span>
    </div>
  );
}

export function MarketRadar({
  items,
  metrics,
  nearIds,
  checkedOn,
}: {
  items: Insight[];
  metrics: Metric[];
  nearIds: string[];
  checkedOn: string;
}) {
  const [tab, setTab] = useState<"all" | InsightCategory>("all");
  const [view, setView] = useState<"news" | "numbers">("news");
  const near = new Set(nearIds);
  const shown = items
    .filter((i) => tab === "all" || i.category === tab)
    .sort((a, b) => Number(near.has(b.id)) - Number(near.has(a.id)) || b.published.localeCompare(a.published));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-2xl border border-signal/50 bg-signal/10 p-3.5">
        <ShieldCheck aria-hidden size={22} className="mt-0.5 shrink-0 text-signal" />
        <p className="text-[12px] leading-snug text-text-2">
          Every item names its source and date. <strong className="text-text">Verified</strong> means the source says it happened or is open.{" "}
          <strong className="text-text">Planned</strong> and <strong className="text-text">Undecided</strong> are not built or settled yet.
          Nothing here is a forecast.
        </p>
      </div>

      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-2xl border border-border bg-surface p-1">
        {(["news", "numbers"] as const).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`rounded-xl py-2.5 text-[13px] font-extrabold ${view === v ? "bg-accent text-bg" : "text-text-2"}`}
          >
            {v === "news" ? "Projects & changes" : "Market numbers"}
          </button>
        ))}
      </div>

      {view === "news" ? (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                aria-pressed={tab === t.key}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-[12px] font-bold ${
                  tab === t.key ? "border-accent bg-accent/15 text-accent" : "border-border text-text-2"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {shown.map((i) => (
            <Card key={i.id} i={i} near={near.has(i.id)} now={checkedOn} />
          ))}
        </>
      ) : (
        <>
          <h2 className="text-[13px] font-extrabold tracking-[1.4px] text-text-2">HOME SALES</h2>
          {metrics.filter((m) => m.group === "sales").map((m) => <MetricRow key={m.id} m={m} />)}
          <h2 className="pt-1 text-[13px] font-extrabold tracking-[1.4px] text-text-2">RENTS</h2>
          {metrics.filter((m) => m.group === "rent").map((m) => <MetricRow key={m.id} m={m} />)}
          <p className="text-[11px] leading-snug text-text-3">
            Different companies measure different areas and months, so the numbers do not match and are not averaged together.
            None of these is a value for your property.
          </p>
        </>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-text-3">
        <Radar aria-hidden size={12} /> Last checked by HBI {niceDate(checkedOn)}. Items are added by hand from the sources shown.
      </p>
    </div>
  );
}
