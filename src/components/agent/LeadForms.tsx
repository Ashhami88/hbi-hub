"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addLead, updateLead } from "@/app/agent/actions";
import { leadStatuses, leadStatusLabel, type LeadStatus } from "@/config/agent-leads";

const field = "h-12 w-full rounded-xl border border-border bg-surface px-3 text-[15px]";
const label = "flex flex-col gap-1 text-[13px] font-bold";

export function NewLeadForm() {
  const router = useRouter();
  const [v, setV] = useState({ name: "", contact: "", bedrooms: "", budgetMin: "", budgetMax: "", interestedIn: "", note: "" });
  const [test, setTest] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await addLead({ ...v, test });
          if (r.error) setError(r.error);
          else router.push(`/agent/leads/${r.id}`);
        });
      }}
    >
      <label className={label}>Name<input className={field} value={v.name} onChange={set("name")} maxLength={80} required /></label>
      <label className={label}>Phone or email<input className={field} value={v.contact} onChange={set("contact")} maxLength={120} /></label>
      <label className={label}>Bedrooms (for example 2-3 BR)<input className={field} value={v.bedrooms} onChange={set("bedrooms")} maxLength={20} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>Budget from ($)<input className={field} inputMode="numeric" value={v.budgetMin} onChange={set("budgetMin")} /></label>
        <label className={label}>Budget up to ($)<input className={field} inputMode="numeric" value={v.budgetMax} onChange={set("budgetMax")} /></label>
      </div>
      <label className={label}>Interested in (property or area)<input className={field} value={v.interestedIn} onChange={set("interestedIn")} maxLength={120} /></label>
      <label className={label}>Note<textarea className={`${field} h-24 py-2`} value={v.note} onChange={set("note")} maxLength={1000} /></label>
      <label className="flex items-center gap-2 text-[13px] text-text-2">
        <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} /> Mark as TEST (fake lead)
      </label>
      {error && <span role="alert" className="text-[13px] font-semibold text-warn">{error}</span>}
      <button type="submit" disabled={busy} className="glow h-[52px] rounded-2xl bg-accent text-base font-extrabold text-bg disabled:opacity-60">
        {busy ? "Saving…" : "Add lead"}
      </button>
    </form>
  );
}

export function LeadControls({ id, status, nurture, note }: { id: string; status: LeadStatus; nurture: boolean; note: string }) {
  const router = useRouter();
  const [text, setText] = useState(note);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const save = (patch: { status?: string; nurture?: boolean; note?: string }) =>
    start(async () => {
      const r = await updateLead(id, patch);
      setError(r.error ?? "");
      if (!r.error) router.refresh();
    });
  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs font-bold tracking-[1px] text-text-2">STATUS</span>
      <div className="grid grid-cols-2 gap-2">
        {leadStatuses.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => save({ status: s })}
            className={`min-h-11 rounded-xl border px-2 text-[13px] font-bold ${s === status ? "border-accent bg-accent/10 text-accent" : "border-border bg-surface"}`}
          >
            {leadStatusLabel[s]}
          </button>
        ))}
      </div>
      <button type="button" disabled={busy} onClick={() => save({ nurture: !nurture })} className="min-h-11 rounded-xl border border-border bg-surface text-[13px] font-bold">
        {nurture ? "Move back to Active" : "Move to Nurture"}
      </button>
      <label className={label}>Note
        <textarea className={`${field} h-24 py-2`} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
      </label>
      <button type="button" disabled={busy || text === note} onClick={() => save({ note: text })} className="min-h-11 rounded-xl border border-accent text-[13px] font-extrabold text-accent disabled:opacity-50">
        Save note
      </button>
      {error && <span role="alert" className="text-[13px] font-semibold text-warn">{error}</span>}
      <p className="text-xs text-text-3">
        Don&apos;t send a showing day or time until the lead has pre-qualified. Showings and lease talk are for licensed agents.
      </p>
    </div>
  );
}
