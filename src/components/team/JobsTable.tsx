"use client";

import { useMemo, useState, type ReactNode } from "react";
import { RefNo } from "@/components/RefNo";
import { ago, type JobRow, type JobStatusChip, type JobTab } from "@/lib/jobs-table";

const PAGE = 10;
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
  return (
    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${p === "Urgent" ? "border-warn/60 bg-warn/10 text-warn" : "border-border bg-white/5 text-text-2"}`}>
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

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => (tab === "all" || tab === "action" ? true : r.tab === tab) && (!term || r.search.includes(term)));
  }, [rows, tab, q]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const slice = shown.slice(cur * PAGE, cur * PAGE + PAGE);
  const now = new Date();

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
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="Search jobs, property, pro…"
            aria-label="Search jobs"
            className="h-11 rounded-xl border border-border bg-bg px-3 text-[14px]"
          />
          {shown.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-4 text-sm text-text-2">No jobs match.</div>
          ) : (
            <>
              <div className="hidden overflow-hidden rounded-2xl border border-border bg-surface lg:block">
                <table className="w-full text-left text-[13px]">
                  <thead className="text-[11px] tracking-wider text-text-2">
                    <tr>
                      {["JOB #", "ISSUE", "PROPERTY / UNIT", "PRO", "PRIORITY", "STATUS", "AMOUNT", "UPDATED"].map((h) => (
                        <th key={h} className="px-3 py-2.5 font-bold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {slice.map((r) => (
                      <tr key={r.id} className="border-t border-border">
                        <td className="px-3 py-3"><RefNo value={r.ref} /></td>
                        <td className="px-3 py-3 font-bold">{r.issue}</td>
                        <td className="px-3 py-3 text-[12px] text-text-2">{r.place}</td>
                        <td className="px-3 py-3">{r.pro}</td>
                        <td className="px-3 py-3"><Priority p={r.priority} /></td>
                        <td className="px-3 py-3">
                          <span className="flex items-center gap-1.5">
                            <Chip t={r.chip} />
                            {r.needsAction && (
                              <button type="button" onClick={() => setTab("action")} className="text-[11px] font-extrabold text-accent underline">
                                Act
                              </button>
                            )}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-extrabold">{r.amount}</td>
                        <td className="px-3 py-3 text-[12px] text-text-2">{ago(r.updatedAt, now)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col gap-2 lg:hidden">
                {slice.map((r) => (
                  <li key={r.id} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <RefNo value={r.ref} />
                        <span className="text-[14px] font-extrabold">{r.issue}</span>
                      </span>
                      <span className="text-[14px] font-extrabold">{r.amount}</span>
                    </div>
                    <span className="text-[12px] text-text-2">{r.place} · {r.pro}</span>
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
                <span className="flex gap-2">
                  <button type="button" disabled={cur === 0} onClick={() => setPage(cur - 1)} className="rounded-lg border border-border px-3 py-1 font-bold disabled:opacity-40">Back</button>
                  <button type="button" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="rounded-lg border border-border px-3 py-1 font-bold disabled:opacity-40">Next</button>
                </span>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
