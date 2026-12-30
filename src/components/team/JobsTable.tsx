"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Droplet, Flame, Lock, MapPin, Search, UserCircle, Wrench, Zap, type LucideIcon } from "lucide-react";
import { RefNo } from "@/components/RefNo";
import { ago, submitted, type JobRow, type JobStatusChip, type JobTab } from "@/lib/jobs-table";

const PAGE = 10;
const issueIcon: Record<string, LucideIcon> = { leak: Droplet, no_heat: Flame, lock: Lock, electrical: Zap };
const ranges = [
  { id: "7", label: "Last 7 days", days: 7 },
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "all", label: "All time", days: 0 },
];
function IssueCell({ id, label }: { id: string; label: string }) {
  const Icon = issueIcon[id] ?? Wrench;
  return (
    <span className="flex items-center gap-2 font-bold">
      <Icon aria-hidden size={16} className="shrink-0 text-accent" />
      {label}
    </span>
  );
}
function Place({ text }: { text: string }) {
  const [first, ...rest] = text.split(" · ");
  return (
    <span className="flex items-start gap-1.5">
      <MapPin aria-hidden size={14} className="mt-0.5 shrink-0 text-accent" />
      <span className="flex min-w-0 flex-col text-[12px] leading-snug">
        <span className="font-bold text-text">{first}</span>
        {rest.length > 0 && <span className="text-text-2">{rest.join(" · ")}</span>}
      </span>
    </span>
  );
}
function Who({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <UserCircle aria-hidden size={18} className="shrink-0 text-text-2" />
      {name}
    </span>
  );
}
const tabs: { id: JobTab | "all" | "action"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "action", label: "Needs action" },
  { id: "new", label: "New" },
  { id: "assigned", label: "Assigned" },
  { id: "progress", label: "In Progress" },
  { id: "review", label: "HBI Review" },
  { id: "done", label: "Completed" },
  { id: "late", label: "Late" },
];

const chipCls: Record<JobStatusChip, string> = {
  New: "border-border text-text-2 bg-white/5",
  Assigned: "border-purple-400/50 text-purple-300 bg-purple-400/10",
  "In Progress": "border-signal/50 text-signal bg-signal/10",
  "HBI Review": "border-accent/60 text-accent bg-accent/10",
  "On hold": "border-warn/60 text-warn bg-warn/10",
  Completed: "border-good/50 text-good-text bg-good/10",
  Late: "border-red-400/60 text-red-300 bg-red-400/10",
  Cancelled: "border-border text-text-2 bg-white/5",
  Refunded: "border-border text-text-2 bg-white/5",
};

function Chip({ t }: { t: JobStatusChip }) {
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${chipCls[t]}`}>{t}</span>;
}
function Priority({ p }: { p: string }) {
  if (p === "Urgent")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-warn px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-bg uppercase shadow-[0_0_12px_-2px_var(--color-warn)]">
        <span aria-hidden className="size-1.5 rounded-full bg-bg" /> Urgent
      </span>
    );
  return (
    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${p === "Premium" ? "border-accent/60 bg-accent/10 text-accent" : "border-border bg-white/5 text-text-2"}`}>
      {p}
    </span>
  );
}

/** The Jobs table: search, status tabs, pages. "Needs action" shows the existing action cards, passed in as children. */
export function JobsTable({
  rows,
  counts,
  actionCards,
}: {
  rows: JobRow[];
  counts: Record<string, number>;
  actionCards: ReactNode;
}) {
  const [tab, setTab] = useState<string>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [prop, setProp] = useState("all");
  const [range, setRange] = useState("all");
  const [now] = useState(() => new Date());
  const props = useMemo(() => [...new Set(rows.map((r) => r.property).filter(Boolean))].sort(), [rows]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const days = ranges.find((x) => x.id === range)?.days ?? 0;
    const since = days ? now.getTime() - days * 86_400_000 : 0;
    return rows.filter(
      (r) =>
        (tab === "all" || tab === "action" ? true : r.tab === tab) &&
        (prop === "all" || r.property === prop) &&
        (!since || new Date(r.updatedAt).getTime() >= since) &&
        (!term || r.search.includes(term)),
    );
  }, [rows, tab, q, prop, range, now]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const slice = shown.slice(cur * PAGE, cur * PAGE + PAGE);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const on = tab === t.id;
          const n = counts[t.id] ?? 0;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setTab(t.id);
                setPage(0);
              }}
              className={`rounded-full border px-3.5 py-1.5 text-[12px] font-bold ${on ? "border-accent bg-accent text-bg" : "border-border"}`}
            >
              {t.label} ({n})
            </button>
          );
        })}
      </div>

      {tab === "action" ? (
        counts.action === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-4 text-sm font-bold text-good-text">All clear here.</div>
        ) : (
          actionCards
        )
      ) : (
        <>
          <div className="flex flex-col gap-2 lg:flex-row">
            <label className="relative min-w-0 flex-1">
              <Search aria-hidden size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-2" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                placeholder="Search jobs, property, pro…"
                aria-label="Search jobs"
                className="h-11 w-full rounded-xl border border-border bg-bg pr-3 pl-9 text-[14px]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 lg:flex">
              <select value={prop} onChange={(e) => { setProp(e.target.value); setPage(0); }} aria-label="Property" className="h-11 rounded-xl border border-border bg-bg px-3 text-[13px] font-bold">
                <option value="all">All Properties</option>
                {props.map((p) => (<option key={p} value={p}>{p}</option>))}
              </select>
              <select value={range} onChange={(e) => { setRange(e.target.value); setPage(0); }} aria-label="Date range" className="h-11 rounded-xl border border-border bg-bg px-3 text-[13px] font-bold">
                {ranges.map((x) => (<option key={x.id} value={x.id}>{x.label}</option>))}
              </select>
            </div>
          </div>
          {shown.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-4 text-sm text-text-2">No jobs match.</div>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-2xl border border-accent/30 bg-surface shadow-[0_0_24px_-12px_var(--color-accent)] lg:block">
                <table className="w-full text-left text-[13px]">
                  <thead className="text-[11px] tracking-wider text-text-2">
                    <tr>
                      {["JOB #", "SUBMITTED", "ISSUE", "PROPERTY / UNIT", "PRO", "STATUS", "AMOUNT"].map((h) => (
                        <th key={h} className="px-2.5 py-2.5 font-bold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {slice.map((r) => (
                      <tr key={r.id} className={`border-t border-border ${r.priority === "Urgent" && r.tab !== "done" && r.tab !== null ? "shadow-[inset_3px_0_0_var(--color-warn)]" : ""}`}>
                        <td className="px-2.5 py-3"><RefNo value={r.ref} /></td>
                        <td className="px-2.5 py-3"><span className="flex flex-col text-[12px] leading-snug"><span className="font-bold">{submitted(r.submittedAt).date}</span><span className="text-text-2">{submitted(r.submittedAt).time}</span></span></td>
                        <td className="px-2.5 py-3"><div className="flex flex-col items-start gap-1"><IssueCell id={r.issueId} label={r.issue} /><Priority p={r.priority} /></div></td>
                        <td className="px-2.5 py-3"><Place text={r.place} /></td>
                        <td className="px-2.5 py-3"><Who name={r.pro} /></td>
                        <td className="px-2.5 py-3">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <Chip t={r.chip} />
                            {r.needsAction && (
                              <button type="button" onClick={() => setTab("action")} className="text-[11px] font-extrabold text-accent underline">
                                Act
                              </button>
                            )}
                          </span>
                        </td>
                        <td className="px-2.5 py-3"><span className="flex flex-col"><span className="font-extrabold">{r.amount}</span><span className="text-[11px] text-text-2">{ago(r.updatedAt, now)}</span></span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col gap-2 lg:hidden">
                {slice.map((r) => (
                  <li key={r.id} className={`flex flex-col gap-1.5 rounded-2xl border bg-surface p-3 ${r.priority === "Urgent" && r.tab !== "done" && r.tab !== null ? "border-warn/70" : "border-border"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <RefNo value={r.ref} />
                        <IssueCell id={r.issueId} label={r.issue} />
                      </span>
                      <span className="text-[14px] font-extrabold">{r.amount}</span>
                    </div>
                    <Place text={r.place} />
                    <Who name={r.pro} />
                    <span className="text-[12px] text-text-2">Submitted {submitted(r.submittedAt).date}, {submitted(r.submittedAt).time}</span>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><Chip t={r.chip} /><Priority p={r.priority} /></span>
                      <span className="flex items-center gap-2 text-[11px] text-text-2">
                        {r.needsAction && (
                          <button type="button" onClick={() => setTab("action")} className="font-extrabold text-accent underline">Act</button>
                        )}
                        {ago(r.updatedAt, now)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between text-[12px] text-text-2">
                <span>Showing {cur * PAGE + 1}–{Math.min(shown.length, cur * PAGE + PAGE)} of {shown.length} jobs</span>
                <span className="flex items-center gap-1.5">
                  <button type="button" disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label="Previous page" className="size-8 rounded-lg border border-border font-bold disabled:opacity-40">‹</button>
                  {Array.from({ length: Math.min(pages, 5) }, (_, i) => {
                    const n = pages <= 5 ? i : Math.max(0, Math.min(cur - 2, pages - 5)) + i;
                    return (
                      <button key={n} type="button" onClick={() => setPage(n)} aria-current={n === cur ? "page" : undefined} className={`size-8 rounded-lg border text-[12px] font-extrabold ${n === cur ? "border-accent bg-accent text-bg" : "border-border"}`}>
                        {n + 1}
                      </button>
                    );
                  })}
                  <button type="button" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label="Next page" className="size-8 rounded-lg border border-border font-bold disabled:opacity-40">›</button>
                </span>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
