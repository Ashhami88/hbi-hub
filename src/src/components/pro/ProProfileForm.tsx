"use client";

import { useActionState } from "react";
import { saveProProfile, type ProfileState } from "@/app/pro/profile/actions";

const input = "h-12 rounded-xl border border-border bg-bg px-3 text-[15px]";

export type ProProfileFormValues = {
  full_name: string;
  business_name: string;
  area: string;
  bio: string;
  trades: string[];
};

export function ProProfileForm({ values }: { values: ProProfileFormValues }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(
    saveProProfile,
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-extrabold">Your work profile</h2>
        <p className="text-xs leading-snug text-text-2">
          Owners see your name, business, trades, service area and introduction in the HBI Network. Your account email stays private.
        </p>
      </div>
      <Field label="Your name" id="pro-name">
        <input id="pro-name" name="full_name" required minLength={2} maxLength={80} defaultValue={values.full_name} className={input} />
      </Field>
      <Field label="Business or crew name" id="pro-business">
        <input id="pro-business" name="business_name" maxLength={100} defaultValue={values.business_name} placeholder="Optional" className={input} />
      </Field>
      <Field label="Trades" id="pro-trades" hint="Separate trades with commas, such as Plumbing, Handyman.">
        <input id="pro-trades" name="trades" maxLength={600} defaultValue={values.trades.join(", ")} placeholder="Plumbing, Handyman" className={input} />
      </Field>
      <Field label="Service area" id="pro-area" hint="Keep this general. Don’t enter your home address.">
        <input id="pro-area" name="area" maxLength={120} defaultValue={values.area} placeholder="Baltimore · North" className={input} />
      </Field>
      <Field label="Introduction" id="pro-bio" hint="What should a property manager know about your work? Up to 500 characters.">
        <textarea id="pro-bio" name="bio" maxLength={500} rows={4} defaultValue={values.bio} placeholder="Share your experience and the jobs you do best." className="resize-y rounded-xl border border-border bg-bg p-3 text-[15px]" />
      </Field>
      {state.error && <p role="alert" className="text-[13px] font-semibold text-warn">{state.error}</p>}
      {state.done && <p role="status" className="text-[13px] font-semibold text-good-text">{state.done}</p>}
      <button type="submit" disabled={pending} className="glow h-[50px] rounded-[14px] bg-text text-[15px] font-extrabold text-bg disabled:opacity-50">
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

function Field({
  label,
  id,
  hint,
  children,
}: {
  label: string;
  id: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-bold">{label}</label>
      {children}
      {hint && <span className="text-[11px] leading-snug text-text-2">{hint}</span>}
    </div>
  );
}
