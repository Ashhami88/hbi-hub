"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ChevronDown, ScanFace } from "lucide-react";
import { sides, type AppRole } from "@/config/sides";
import { signIn, type FormState } from "@/app/auth-actions";

const inputClass =
  "h-12 rounded-xl border border-border bg-surface px-3.5 text-[15px] text-text placeholder:text-text-3 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

/** The sign-in form from the prototype's SignIn screen. */
export function SignInForm({ notice }: { notice?: string }) {
  const [role, setRole] = useState<AppRole>("pro");
  const [faceIdNote, setFaceIdNote] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    signIn,
    {},
  );
  const current = sides.find((s) => s.role === role)!;

  return (
    <form action={action} className="flex flex-1 flex-col gap-[18px]">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="role" className="text-[13px] font-bold">
          I&apos;m signing in as
        </label>
        <div className="relative">
          <select
            id="role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value as AppRole)}
            className={`${inputClass} w-full appearance-none pr-10 font-semibold`}
          >
            {sides.map((s) => (
              <option key={s.role} value={s.role}>
                {s.pickerLabel} · {s.pickerNote}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-text-2"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login" className="text-[13px] font-bold">
            Email or phone
          </label>
          <input
            id="login"
            name="login"
            type="text"
            autoComplete="username"
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className="text-[13px] font-bold">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="py-1 text-xs font-semibold text-accent"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            className={inputClass}
          />
        </div>
      </div>

      {(state.error || notice) && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error ?? notice}
        </p>
      )}

      <div className="flex flex-col gap-2.5">
        <button
          type="submit"
          disabled={pending}
          className="glow h-[54px] rounded-[14px] bg-text text-base font-extrabold text-bg disabled:opacity-60"
        >
          {pending ? "Signing in…" : `Sign in as ${current.pickerLabel}`}
        </button>
        <button
          type="button"
          onClick={() => setFaceIdNote(true)}
          className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-border text-sm font-bold"
        >
          <ScanFace aria-hidden="true" size={18} />
          Use Face ID
        </button>
        {faceIdNote && (
          <p className="text-center text-xs text-text-2">
            Face ID comes with the phone app. Use your password for now.
          </p>
        )}
      </div>

      <p className="mt-auto text-center text-[13px] text-text-2">
        {current.joinLine}
        {(role === "pro" || role === "owner" || role === "agent") && (
          <>
            {" "}
            <Link
              href={`/sign-up?role=${role}`}
              className="font-bold text-accent"
            >
              Sign up
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
