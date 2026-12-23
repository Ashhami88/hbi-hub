"use client";

import { useActionState } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { setPassword, type FormState } from "@/app/auth-actions";

const inputClass =
  "h-12 rounded-xl border border-border bg-surface px-3.5 text-[15px] placeholder:text-text-3 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

/** Reached from an invite link or a reset link (the proxy requires a session). */
export default function SetPasswordPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    setPassword,
    {},
  );
  return (
    <AuthScreen>
      <form action={action} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-extrabold">Create your password</h2>
          <p className="text-[13px] text-text-2">Use at least 10 characters.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-[13px] font-bold">
            New password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="confirm" className="text-[13px] font-bold">
            Type it again
          </label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            className={inputClass}
          />
        </div>
        {state.error && (
          <p role="alert" className="text-[13px] font-semibold text-warn">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="glow h-[54px] rounded-[14px] bg-text text-base font-extrabold text-bg disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save password"}
        </button>
      </form>
    </AuthScreen>
  );
}
