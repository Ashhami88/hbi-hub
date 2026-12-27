import { describe, expect, it } from "vitest";
import { ago, attention, notice, progressDone, stages, type RequestJob } from "./requests";

const base: RequestJob = {
  status: "open", requested_at: "2026-12-20T15:00:00Z", paid_at: "2026-12-20T15:01:00Z", accepted_at: null,
  checked_in_at: null, closed_at: null, review_deadline: null, reviewed_at: null, cancelled_at: null,
};

describe("stages", () => {
  it("has six stages, with On the way always off", () => {
    const s = stages(base);
    expect(s.map((x) => x.label)).toEqual(["Submitted", "Pro assigned", "On the way", "In progress", "Review", "Complete"]);
    expect(s[2].state).toBe("off");
  });
  it("marks Pro assigned as the current step while finding a pro", () => {
    const s = stages(base);
    expect(s[0].state).toBe("done");
    expect(s[1].state).toBe("current");
    expect(s[3].state).toBe("todo");
  });
  it("moves to In progress, then Review", () => {
    const a = stages({ ...base, status: "checked_in", accepted_at: "2026-12-20T16:00:00Z", checked_in_at: "2026-12-20T17:00:00Z" });
    expect(a[3].state).toBe("done");
    expect(a[4].state).toBe("current");
    const r = stages({ ...base, status: "in_review", accepted_at: "x", checked_in_at: "y", closed_at: "z" });
    expect(r[4].state).toBe("done");
    expect(r[5].state).toBe("current");
  });
  it("completes after approval", () => {
    const s = stages({ ...base, status: "approved", accepted_at: "a", checked_in_at: "b", closed_at: "c", reviewed_at: "d" });
    expect(s.filter((x) => x.state === "current")).toHaveLength(0);
    expect(s[5].state).toBe("done");
  });
  it("shows no current step on a cancelled request", () => {
    expect(stages({ ...base, status: "cancelled" }).some((x) => x.state === "current")).toBe(false);
  });
  it("says on hold when disputed", () => {
    const s = stages({ ...base, status: "disputed", accepted_at: "a", checked_in_at: "b", closed_at: "c" });
    expect(s[5].state).toBe("current");
  });
  it("counts finished real stages", () => {
    expect(progressDone(base)).toBe(0);
    expect(progressDone({ ...base, status: "checked_in", accepted_at: "a", checked_in_at: "b" })).toBe(2);
  });
});

describe("attention", () => {
  it("flags review and payment as needing the owner", () => {
    expect(attention({ ...base, status: "in_review" }).lane).toBe("you");
    expect(attention({ ...base, status: "awaiting_payment" }).lane).toBe("you");
  });
  it("uses the pro name when known", () => {
    expect(attention({ ...base, status: "accepted", proName: "Sam" }).headline).toBe("Sam accepted");
  });
  it("files finished work as done", () => {
    for (const s of ["approved", "refunded", "cancelled"] as const) expect(attention({ ...base, status: s }).lane).toBe("done");
  });
});

describe("notice", () => {
  const n = (to: string | null, type = "status") => ({ id: "1", job_id: "j", job_title: "t", event_type: type, from_status: null, to_status: to, created_at: "", read_at: null });
  it("covers the four events the owner asked for", () => {
    expect(notice(n("accepted")).text).toMatch(/accepted/);
    expect(notice(n(null, "photo")).text).toMatch(/photos/i);
    expect(notice(n("in_review")).text).toMatch(/approval/i);
    expect(notice(n("approved")).text).toMatch(/completed/i);
  });
});

describe("ago", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  it("formats recent times", () => {
    expect(ago("2026-12-26T11:59:30Z", now)).toBe("just now");
    expect(ago("2026-12-26T11:55:00Z", now)).toBe("5 min ago");
    expect(ago("2026-12-26T09:00:00Z", now)).toBe("3 h ago");
    expect(ago("2026-12-24T12:00:00Z", now)).toBe("2 d ago");
  });
});
