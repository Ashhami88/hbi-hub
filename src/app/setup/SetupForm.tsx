"use client";

import { useActionState } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { saveKeys, type SetupState } from "./actions";

const inputClass =
  "h-12 rounded-xl border border-border bg-surface px-3.5 text-[15px] placeholder:text-text-3 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

const boxes = [
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    label: "1. Project URL",
    placeholder: "https://….supabase.co",
    secret: false,
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    label: "2. Publishable key",
    placeholder: "sb_publishable_…",
    secret: true,
  },
  {
    name: "SUPABASE_SECRET_KEY",
    label: "3. Secret key",
    placeholder: "sb_secret_…",
    secret: true,
  },
];

/** Development-only helper for pasting Supabase keys into .env.local. */
export function SetupForm() {
  const [state, action, pending] = useActionState<SetupState, FormData>(
    saveKeys,
    {},
  );
  return (
    <AuthScreen>
      <form action={action} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-extrabold">Connect Supabase</h2>
          <p className="text-[13px] text-text-2">
            Paste each value into its box, then press Save. They are saved on
            this computer only.
          </p>
        </div>
        {boxes.map((b) => (
          <div key={b.name} className="flex flex-col gap-1.5">
            <label htmlFor={b.name} className="text-[13px] font-bold">
              {b.label}
            </label>
            <input
              id={b.name}
              name={b.name}
              type={b.secret ? "password" : "text"}
              autoComplete="off"
              spellCheck={false}
              placeholder={b.placeholder}
              className={inputClass}
            />
          </div>
        ))}
        {state.error && (
          <p role="alert" className="text-[13px] font-semibold text-warn">
            {state.error}
          </p>
        )}
        {state.saved && (
          <p role="status" className="text-[13px] font-semibold text-good-text">
            Saved: {state.saved.join(", ")}. You can tell Claude it&apos;s done.
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="glow h-[54px] rounded-[14px] bg-text text-base font-extrabold text-bg disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </form>
    </AuthScreen>
  );
}
