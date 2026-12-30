"use client";

import { useActionState, useRef, useTransition } from "react";
import {
  addCampaign,
  addPost,
  addTask,
  deleteCampaign,
  deletePost,
  deleteTask,
  setTaskDone,
  updateCampaign,
  type MState,
} from "@/app/team/marketing/actions";

const input = "h-10 w-full rounded-xl border border-border bg-bg px-3 text-[14px]";
const submit = "h-10 rounded-full bg-accent px-5 text-[13px] font-extrabold text-bg disabled:opacity-60";

function Msg({ s }: { s: MState }) {
  if (s.error) return <span className="text-[12px] font-bold text-warn">{s.error}</span>;
  if (s.done) return <span className="text-[12px] font-bold text-good-text">Saved.</span>;
  return null;
}

function useForm(action: (s: MState, f: FormData) => Promise<MState>) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, run, pending] = useActionState(async (s: MState, f: FormData) => {
    const r = await action(s, f);
    if (r.done) ref.current?.reset();
    return r;
  }, {} as MState);
  return { ref, state, run, pending };
}

export function CampaignForm() {
  const { ref, state, run, pending } = useForm(addCampaign);
  return (
    <form ref={ref} action={run} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-extrabold">Add a campaign</span>
      <input name="name" placeholder="Name, like Owner Acquisition – Baltimore" className={input} maxLength={120} />
      <input name="goal" placeholder="One-line goal" className={input} maxLength={200} />
      <div className="grid grid-cols-3 gap-2">
        <select name="status" defaultValue="active" className={input}>
          <option value="active">Active</option>
          <option value="scheduled">Scheduled</option>
          <option value="ended">Ended</option>
        </select>
        <input name="reach" inputMode="numeric" placeholder="Reach" className={input} />
        <input name="leads" inputMode="numeric" placeholder="Leads" className={input} />
      </div>
      <span className="text-[11px] text-text-2">Reach and leads are numbers you type in. They show as entered by you.</span>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={submit}>Add campaign</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

export function PostForm() {
  const { ref, state, run, pending } = useForm(addPost);
  return (
    <form ref={ref} action={run} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-extrabold">Plan a post</span>
      <input name="title" placeholder="Title, like Owner Benefits with HBI" className={input} maxLength={160} />
      <div className="grid grid-cols-2 gap-2">
        <select name="channel" defaultValue="instagram" className={input}>
          <option value="instagram">Instagram</option>
          <option value="facebook">Facebook</option>
          <option value="linkedin">LinkedIn</option>
          <option value="tiktok">TikTok</option>
          <option value="other">Other</option>
        </select>
        <input name="date" type="date" className={input} />
      </div>
      <span className="text-[11px] text-text-2">This is a plan only. Nothing is posted anywhere from here.</span>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={submit}>Add to calendar</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

export function TaskForm() {
  const { ref, state, run, pending } = useForm(addTask);
  return (
    <form ref={ref} action={run} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-extrabold">Add a task</span>
      <div className="grid grid-cols-[1fr_150px] gap-2">
        <input name="title" placeholder="What needs doing?" className={input} maxLength={160} />
        <input name="due" type="date" className={input} />
      </div>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={submit}>Add task</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

/** Checkbox that marks a task done or not done. */
export function TaskCheck({ id, done }: { id: string; done: boolean }) {
  const [pending, start] = useTransition();
  return (
    <input
      type="checkbox"
      aria-label={done ? "Mark not done" : "Mark done"}
      checked={done}
      disabled={pending}
      onChange={(e) => start(async () => void (await setTaskDone(id, e.target.checked)))}
      className="size-5 shrink-0 accent-[#e8b84a]"
    />
  );
}

/** A small "Remove" button that asks first. */
export function RemoveButton({ kind, id }: { kind: "campaign" | "post" | "task"; id: string }) {
  const [pending, start] = useTransition();
  const fn = { campaign: deleteCampaign, post: deletePost, task: deleteTask }[kind];
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm("Remove this? It can't be undone.")) start(async () => void (await fn(id)));
      }}
      className="text-[12px] font-bold text-text-2 underline disabled:opacity-60"
    >
      Remove
    </button>
  );
}

/** Change a campaign's status or its typed-in numbers. */
export function CampaignEdit({ id, status, reach, leads }: { id: string; status: string; reach: number; leads: number }) {
  const [pending, start] = useTransition();
  const save = (patch: { status?: string; reach?: number; leads?: number }) =>
    start(async () => void (await updateCampaign(id, patch)));
  const num = (v: string) => (/^\d+$/.test(v.replace(/,/g, "")) ? Number(v.replace(/,/g, "")) : null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        defaultValue={status}
        disabled={pending}
        onChange={(e) => save({ status: e.target.value })}
        className="h-8 rounded-lg border border-border bg-bg px-2 text-[12px]"
      >
        <option value="active">Active</option>
        <option value="scheduled">Scheduled</option>
        <option value="ended">Ended</option>
      </select>
      <input
        defaultValue={reach}
        inputMode="numeric"
        aria-label="Reach"
        disabled={pending}
        onBlur={(e) => { const n = num(e.target.value); if (n !== null && n !== reach) save({ reach: n }); }}
        className="h-8 w-20 rounded-lg border border-border bg-bg px-2 text-[12px]"
      />
      <input
        defaultValue={leads}
        inputMode="numeric"
        aria-label="Leads"
        disabled={pending}
        onBlur={(e) => { const n = num(e.target.value); if (n !== null && n !== leads) save({ leads: n }); }}
        className="h-8 w-16 rounded-lg border border-border bg-bg px-2 text-[12px]"
      />
    </div>
  );
}
