"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Handshake, Home, ScanFace, Settings, UsersRound, Wrench } from "lucide-react";
import { sides, type AppRole } from "@/config/sides";
import { signIn, type FormState } from "@/app/auth-actions";

const icons = {
  pro: Wrench,
  owner: Home,
  tenant: UsersRound,
  agent: Handshake,
  team: Settings,
} as const;

const inputClass =
  "h-12 rounded-xl border border-white/15 bg-black/40 px-3.5 text-[15px] text-white placeholder:text-white/40 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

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
      <div className="flex flex-col items-center gap-1.5 text-center">
        <button
          type="button"
          onClick={() => setFaceIdNote(true)}
          aria-label="Sign in with Face ID"
          className="flex size-[84px] items-center justify-center rounded-full border border-accent/70 text-accent"
        >
          <ScanFace aria-hidden="true" size={44} strokeWidth={1.5} />
        </button>
        <span className="text-xl font-extrabold">Sign in with Face ID</span>
        {faceIdNote ? (
          <span className="text-xs text-white/70">
            Face ID is coming soon. Use your password for now.
          </span>
        ) : (
          <span className="text-[13px] text-white/70">Secure. Fast. Seamless.</span>
        )}
      </div>
      <div className="glowline" />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 w-full text-center text-sm text-white/80">
          Or choose your portal
        </legend>
        <input type="hidden" name="role" value={role} />
        <div className="grid grid-cols-5 gap-1.5">
          {sides.map((s) => {
            const Icon = icons[s.role];
            const on = s.role === role;
            return (
              <button
                key={s.role}
                type="button"
                aria-pressed={on}
                onClick={() => setRole(s.role)}
                className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-bold ${on ? "border-accent bg-accent/10 text-white shadow-[0_0_14px_color-mix(in_srgb,var(--accent)_40%,transparent)]" : "border-white/15 text-white/80"}`}
              >
                <Icon aria-hidden="true" size={20} className="text-accent" />
                {s.role === "team" ? "Admin" : s.pickerLabel}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login" className="text-[13px] font-bold text-white">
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
            <label htmlFor="password" className="text-[13px] font-bold text-white">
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
          className="glow h-[54px] rounded-[14px] bg-accent text-base font-extrabold text-black disabled:opacity-60"
        >
          {pending ? "Signing in…" : `Sign in as ${current.pickerLabel}`}
        </button>
      </div>

      <p className="mt-auto text-center text-[13px] text-white/70">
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
