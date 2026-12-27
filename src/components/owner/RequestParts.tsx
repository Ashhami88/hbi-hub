import Link from "next/link";
import {
  ChevronDown as HistoryChevron,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Lock,
  MessageSquare,
  PauseCircle,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import { statusLabel, when, type JobStatus } from "@/config/repairs";
import { formatCents } from "@/lib/money";
import type { OwnerJob, ProCard } from "@/lib/owner-data";
import {
  ago,
  attention,
  notice,
  progressDone,
  stages,
  type Lane,
  type Notice,
  type NotificationRow,
  type Stage,
} from "@/lib/requests";

const box = "rounded-2xl border border-border bg-surface";

export const laneStyle: Record<Lane, { chip: string; ring: string; label: string }> = {
  you: { chip: "bg-accent text-bg", ring: "border-accent/70", label: "Needs you" },
  live: { chip: "bg-signal/20 text-signal", ring: "border-signal/50", label: "Live" },
  wait: { chip: "bg-warn/20 text-warn", ring: "border-border", label: "Waiting" },
  done: { chip: "bg-good/20 text-good-text", ring: "border-border", label: "Done" },
};

const placeOf = (j: OwnerJob) => [j.property?.name, j.unit?.label].filter(Boolean).join(" · ");

/** A "live" dot that pulses. Electric blue is reserved for live and intelligence signals. */
export function LiveDot() {
  return (
    <span aria-hidden className="relative flex size-2.5">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60" />
      <span className="relative inline-flex size-2.5 rounded-full bg-signal" />
    </span>
  );
}

/** Six small dots joined by a line. Filled = done, ring = current, dashed = off. */
export function MiniTracker({ job }: { job: OwnerJob }) {
  const s = stages(job);
  return (
    <ol aria-label="Progress" className="flex items-center gap-1">
      {s.map((st, i) => (
        <li key={st.key} className="flex flex-1 items-center gap-1 last:flex-none">
          <span
            title={`${st.label}${st.state === "off" ? " (off for now)" : ""}`}
            className={`size-3 shrink-0 rounded-full border-2 ${
              st.state === "done"
                ? "border-good bg-good"
                : st.state === "current"
                  ? "border-accent bg-bg shadow-[0_0_0_3px_rgba(230,190,90,0.25)]"
                  : st.state === "off"
                    ? "border-dashed border-text-3 bg-bg"
                    : "border-border bg-bg"
            }`}
          />
          {i < s.length - 1 && <span aria-hidden className={`h-0.5 flex-1 rounded ${st.state === "done" ? "bg-good/70" : "bg-border"}`} />}
        </li>
      ))}
    </ol>
  );
}

/** One request on the overview. */
export function RequestCard({ job, proName }: { job: OwnerJob; proName: string | null }) {
  const a = attention({ ...job, proName });
  const ls = laneStyle[a.lane];
  const done = progressDone(job);
  return (
    <Link href={`/owner/request/${job.id}`} className={`${box} ${ls.ring} flex flex-col gap-3 p-4 active:bg-surface-2`}>
      <span className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2 text-[16px] leading-snug font-extrabold">
            {job.title}
            <RefNo value={jobNo(job.job_no)} />
          </span>
          <span className="truncate text-[12px] text-text-2">{placeOf(job)}</span>
        </span>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${ls.chip}`}>{ls.label}</span>
      </span>
      <MiniTracker job={job} />
      <span className="flex items-end justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[14px] font-bold">{a.headline}</span>
          <span className="text-[12px] leading-snug text-text-2">{a.sub}</span>
          {job.status === "in_review" && job.review_deadline && (
            <span className="flex items-center gap-1 pt-0.5 text-[12px] font-bold text-accent">
              <Clock aria-hidden size={12} /> Review by {when(job.review_deadline)}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[14px] font-extrabold">
          {job.total_cents > 0 ? formatCents(job.total_cents) : "Quotes"}
          <ChevronRight aria-hidden size={16} className="text-text-2" />
        </span>
      </span>
      <span className="sr-only">{done} of 5 stages done. Status: {statusLabel[job.status as JobStatus]}</span>
    </Link>
  );
}

const noticeIcon: Record<Notice["icon"], typeof Bell> = {
  pro: UserCheck,
  photo: Camera,
  review: ShieldCheck,
  done: CheckCircle2,
  message: MessageSquare,
  hold: PauseCircle,
  info: Wrench,
};

/** Recent activity, newest first. Unread rows are lit. */
export function ActivityFeed({ items, now }: { items: NotificationRow[]; now: Date }) {
  if (items.length === 0)
    return (
      <div className={`${box} flex flex-col items-center gap-1.5 p-6 text-center`}>
        <Bell aria-hidden size={22} className="text-text-3" />
        <span className="text-[14px] font-bold">Nothing new</span>
        <span className="text-[12px] text-text-2">You&apos;ll see it here the moment a pro accepts, adds photos, or finishes.</span>
      </div>
    );
  return (
    <ul className="flex flex-col gap-2">
      {items.map((n) => {
        const t = notice(n);
        const Icon = noticeIcon[t.icon];
        const unread = !n.read_at;
        return (
          <li key={n.id}>
            <Link
              href={`/owner/request/${n.job_id}`}
              className={`flex items-center gap-3 rounded-2xl border p-3 ${unread ? "border-signal/60 bg-signal/10" : "border-border bg-surface"}`}
            >
              <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full ${unread ? "bg-signal/25" : "bg-surface-2"}`}>
                <Icon size={17} className={unread ? "text-signal" : "text-text-2"} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[13px] leading-snug font-bold">{t.text}</span>
                <span className="truncate text-[12px] text-text-2">
                  {n.job_title} · {ago(n.created_at, now)}
                </span>
              </span>
              {unread && <span aria-label="New" className="size-2 shrink-0 rounded-full bg-signal" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Full vertical tracker for the detail screen. */
export function StageTracker({ job }: { job: OwnerJob }) {
  const s = stages(job);
  return (
    <ol className="flex flex-col">
      {s.map((st, i) => (
        <StageRow key={st.key} st={st} last={i === s.length - 1} />
      ))}
    </ol>
  );
}

function StageRow({ st, last }: { st: Stage; last: boolean }) {
  const dot =
    st.state === "done" ? (
      <span className="flex size-6 items-center justify-center rounded-full bg-good">
        <Check aria-hidden size={14} strokeWidth={3} className="text-bg" />
      </span>
    ) : st.state === "current" ? (
      <span className="flex size-6 items-center justify-center rounded-full border-2 border-accent bg-bg shadow-[0_0_0_4px_rgba(230,190,90,0.22)]">
        <span className="size-2 rounded-full bg-accent" />
      </span>
    ) : st.state === "off" ? (
      <span className="flex size-6 items-center justify-center rounded-full border-2 border-dashed border-text-3 bg-bg">
        <Lock aria-hidden size={11} className="text-text-3" />
      </span>
    ) : (
      <span className="size-6 rounded-full border-2 border-border bg-bg" />
    );
  return (
    <li className="flex gap-3">
      <span className="flex flex-col items-center">
        {dot}
        {!last && <span aria-hidden className={`w-0.5 flex-1 ${st.state === "done" ? "bg-good/70" : "bg-border"}`} style={{ minHeight: 18 }} />}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 pb-4">
        <span
          className={`text-[15px] font-bold ${st.state === "todo" || st.state === "off" ? "text-text-2" : ""} ${st.state === "off" ? "line-through decoration-text-3/60" : ""}`}
        >
          {st.label}
          <span className="sr-only">{st.state === "done" ? " (done)" : st.state === "current" ? " (now)" : st.state === "off" ? " (off for now)" : " (not yet)"}</span>
        </span>
        <span className="text-[12px] leading-snug text-text-2">{st.state === "done" ? when(st.at) : st.note}</span>
      </span>
    </li>
  );
}

const dateOnly = (iso: string | null) =>
  iso ? new Date(iso + (iso.length === 10 ? "T12:00:00Z" : "")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : "";

function Check3({ label, checkedAt, expires }: { label: string; checkedAt: string | null; expires?: string | null }) {
  const ok = !!checkedAt;
  const expired = !!expires && expires < new Date().toISOString().slice(0, 10);
  return (
    <div className="flex items-start gap-2.5">
      <span
        aria-hidden
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${ok && !expired ? "bg-good" : "border-2 border-border"}`}
      >
        {ok && !expired && <Check size={12} strokeWidth={3} className="text-bg" />}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] font-bold">
          {label}: {ok ? (expired ? "expired" : "checked by HBI") : "not on file"}
        </span>
        <span className="text-[11px] leading-snug text-text-2">
          {ok ? `Checked ${dateOnly(checkedAt)}` : "HBI has not recorded a check"}
          {label !== "Background" && ok ? (expires ? ` · expires ${dateOnly(expires)}` : " · expiry not recorded") : ""}
        </span>
      </span>
    </div>
  );
}

/** Assigned professional. Tap to open the three checks. Badges only say what HBI has recorded. */
export function ProCardView({ pro }: { pro: ProCard }) {
  const initial = pro.name.trim()[0]?.toUpperCase() ?? "P";
  return (
    <details className={`${box} group border-accent/40`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-accent bg-bg text-[18px] font-extrabold text-accent">
          {initial}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">YOUR PROFESSIONAL</span>
          <span className="truncate text-[17px] font-extrabold">{pro.name}</span>
          <span className="truncate text-[12px] text-text-2">
            {[pro.business, pro.trades.join(", ")].filter(Boolean).join(" · ") || "Independent professional"}
          </span>
        </span>
        <ChevronRight aria-hidden size={18} className="shrink-0 text-accent transition-transform group-open:rotate-90" />
      </summary>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <Check3 label="License" checkedAt={pro.licenseCheckedAt} expires={pro.licenseExpiresOn} />
        <Check3 label="Insurance" checkedAt={pro.insuredCheckedAt} expires={pro.insuredExpiresOn} />
        <Check3 label="Background" checkedAt={pro.backgroundCheckedAt} />
        <span className="text-[11px] leading-snug text-text-3">
          These show only what HBI has recorded. They are not a promise about the work.
        </span>
      </div>
    </details>
  );
}

export type TimelineItem = { label: string; at: string };

/** What happened, in order, from the job's own times. */
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {items.map((t) => (
        <li key={t.label + t.at} className="flex items-baseline justify-between gap-3 text-[13px]">
          <span className="font-semibold">{t.label}</span>
          <span className="shrink-0 text-[12px] text-text-2">{when(t.at)}</span>
        </li>
      ))}
    </ol>
  );
}

export function timelineOf(j: OwnerJob): TimelineItem[] {
  const out: (TimelineItem | null)[] = [
    { label: "Request submitted", at: j.requested_at },
    j.paid_at ? { label: j.auto_approved ? "Cost auto-approved (under your limit)" : "Cost approved and paid (test money)", at: j.paid_at } : null,
    j.accepted_at ? { label: "Professional accepted", at: j.accepted_at } : null,
    j.checked_in_at ? { label: "Professional checked in", at: j.checked_in_at } : null,
    j.closed_at ? { label: "Photos sent, sent to review", at: j.closed_at } : null,
    j.reviewed_at ? { label: j.status === "refunded" ? "Refunded" : "Approved", at: j.reviewed_at } : null,
    j.cancelled_at ? { label: "Cancelled", at: j.cancelled_at } : null,
  ];
  return out.filter((x): x is TimelineItem => !!x);
}

/** HISTORY as a closed card: the latest step on the line, the full timeline when opened. */
export function HistoryCard({ items, className }: { items: TimelineItem[]; className: string }) {
  const latest = items[items.length - 1];
  return (
    <details className={`${className} group`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">HISTORY · {items.length}</span>
          {latest && <span className="truncate text-[13px] font-semibold">Latest: {latest.label}</span>}
        </span>
        <HistoryChevron aria-hidden size={18} className="shrink-0 text-text-2 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-3">
        <Timeline items={items} />
      </div>
    </details>
  );
}
