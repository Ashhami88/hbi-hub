import type { JobStatus } from "@/config/repairs";

/** The few job fields the Requests screens read. */
export type RequestJob = {
  status: JobStatus;
  requested_at: string;
  paid_at: string | null;
  accepted_at: string | null;
  checked_in_at: string | null;
  closed_at: string | null;
  review_deadline: string | null;
  reviewed_at: string | null;
  cancelled_at: string | null;
};

export type StageState = "done" | "current" | "todo" | "off";
export type Stage = { key: string; label: string; state: StageState; at: string | null; note: string };

/**
 * The six stages. "On the way" is always off: live location sharing stays paused
 * until the privacy review is done (brand.tripSharingEnabled = false).
 */
export function stages(job: RequestJob): Stage[] {
  const complete = job.status === "approved" || job.status === "refunded";
  const cancelled = job.status === "cancelled";
  const raw: { key: string; label: string; at: string | null; done: boolean; todo: string }[] = [
    { key: "submitted", label: "Submitted", at: job.requested_at, done: true, todo: "" },
    { key: "assigned", label: "Pro assigned", at: job.accepted_at, done: !!job.accepted_at, todo: "Waiting for a professional" },
    { key: "on_the_way", label: "On the way", at: null, done: false, todo: "" },
    { key: "in_progress", label: "In progress", at: job.checked_in_at, done: !!job.checked_in_at, todo: "Starts when the pro checks in" },
    { key: "review", label: "Review", at: job.closed_at, done: !!job.closed_at, todo: "Photos arrive here for your OK" },
    { key: "complete", label: "Complete", at: job.reviewed_at, done: complete, todo: "After you approve" },
  ];
  let currentTaken = false;
  return raw.map((s) => {
    if (s.key === "on_the_way")
      return { key: s.key, label: s.label, state: "off", at: null, note: "Off until the privacy review is done" };
    if (s.done) return { key: s.key, label: s.label, state: "done", at: s.at, note: "" };
    if (cancelled) return { key: s.key, label: s.label, state: "todo", at: null, note: "" };
    if (!currentTaken) {
      currentTaken = true;
      const note = s.key === "review" && job.status === "disputed" ? "On hold while HBI looks at it" : s.todo;
      return { key: s.key, label: s.label, state: "current", at: null, note };
    }
    return { key: s.key, label: s.label, state: "todo", at: null, note: s.todo };
  });
}

export type Lane = "you" | "live" | "wait" | "done";
export type Attention = { lane: Lane; headline: string; sub: string };

/** What the owner should know at a glance, and whether it needs them. */
export function attention(job: RequestJob & { proName?: string | null }): Attention {
  const pro = job.proName ?? "Your pro";
  switch (job.status) {
    case "quoting":
      return { lane: "you", headline: "Quotes are coming in", sub: "Pick one when you're ready" };
    case "awaiting_payment":
      return { lane: "you", headline: "Needs your OK", sub: "Approve the cost to send it out" };
    case "open":
      return { lane: "wait", headline: "Finding a professional", sub: "We'll tell you when one accepts" };
    case "accepted":
      return { lane: "live", headline: `${pro} accepted`, sub: "Work starts when they check in" };
    case "checked_in":
      return { lane: "live", headline: `${pro} is on site`, sub: "Photos come to you when it's done" };
    case "in_review":
      return { lane: "you", headline: "Ready for your review", sub: "Check the photos, then approve or report" };
    case "disputed":
      return { lane: "wait", headline: "On hold", sub: "HBI is looking at it. Payment is held." };
    case "approved":
      return { lane: "done", headline: "Complete", sub: "Approved and paid" };
    case "refunded":
      return { lane: "done", headline: "Refunded", sub: "Closed with a refund" };
    case "cancelled":
      return { lane: "done", headline: "Cancelled", sub: "No work was done" };
  }
}

/** 0 to 5: how many of the five real stages (not "On the way") are done. For the thin progress bar. */
export function progressDone(job: RequestJob): number {
  return stages(job).filter((s) => s.state === "done").length - 1;
}

export type NotificationRow = {
  id: string;
  job_id: string;
  job_title: string;
  event_type: string;
  from_status: string | null;
  to_status: string | null;
  created_at: string;
  read_at: string | null;
};

export type Notice = { icon: "pro" | "photo" | "review" | "done" | "message" | "hold" | "info"; text: string };

/** Plain-words owner notice for one notification row. */
export function notice(n: NotificationRow): Notice {
  if (n.event_type === "message") return { icon: "message", text: "New message on this job" };
  if (n.event_type === "photo") return { icon: "photo", text: "New photos were added" };
  switch (n.to_status) {
    case "open":
      return { icon: "info", text: "Sent out to professionals" };
    case "accepted":
      return { icon: "pro", text: "A professional accepted your request" };
    case "checked_in":
      return { icon: "pro", text: "Your pro checked in and started work" };
    case "in_review":
      return { icon: "review", text: "Photos are in. Your approval is needed" };
    case "approved":
      return { icon: "done", text: "Work completed and approved" };
    case "disputed":
      return { icon: "hold", text: "Put on hold. HBI is reviewing" };
    case "cancelled":
      return { icon: "info", text: "Request cancelled" };
    case "refunded":
      return { icon: "done", text: "Refunded" };
    default:
      return { icon: "info", text: "Request updated" };
  }
}

/** "5 min ago", "2 h ago", "Dec 24". Never says "just now" for something older than a minute. */
export function ago(iso: string, now: Date = new Date()): string {
  const s = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}
