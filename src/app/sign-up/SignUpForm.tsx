"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ChevronDown } from "lucide-react";
import { signUp, type SignUpState } from "./actions";

const inputClass =
  "h-12 rounded-xl border border-border bg-surface px-3.5 text-[15px] text-text placeholder:text-text-3 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

type Role = "owner" | "pro" | "agent";
const roleNames: Record<Role, string> = {
  owner: "Owner · I own rental property",
  pro: "Pro · Maintenance and inspections",
  agent: "Agent · Licensed showing agent",
};

function Field({
  id,
  label,
  ...rest
}: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-bold">
        {label}
      </label>
      <input id={id} name={id} className={inputClass} {...rest} />
    </div>
  );
}

/** Sign-up for Owners, Pros and Agents. HBI approves each one before they get in. */
export function SignUpForm({ startRole }: { startRole: Role }) {
  const [role, setRole] = useState<Role>(startRole);
  const [state, action, pending] = useActionState<SignUpState, FormData>(
    signUp,
    {},
  );

  return (
    <form action={action} className="flex flex-1 flex-col gap-[18px]">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="role" className="text-[13px] font-bold">
          I&apos;m signing up as
        </label>
        <div className="relative">
          <select
            id="role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className={`${inputClass} w-full appearance-none pr-10 font-semibold`}
          >
            {(Object.keys(roleNames) as Role[]).map((r) => (
              <option key={r} value={r}>
                {roleNames[r]}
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
        <Field id="name" label="Full name" autoComplete="name" />
        <Field id="email" label="Email" type="email" autoComplete="email" />
        <Field id="phone" label="Phone" type="tel" autoComplete="tel" />
        {role === "pro" && (
          <>
            <Field id="trade" label="Your trade" placeholder="Plumbing, HVAC, electrical…" />
            <Field id="area" label="Area you work in" placeholder="Baltimore City and County" />
          </>
        )}
        {role === "agent" && (
          <Field id="license" label="Real estate license number" />
        )}
        {role === "owner" && (
          <Field
            id="property"
            label="About your property (optional)"
            placeholder="Neighborhood, number of units"
          />
        )}
        <Field id="password" label="Password" type="password" autoComplete="new-password" placeholder="At least 10 characters" />
        <Field id="confirm" label="Type the password again" type="password" autoComplete="new-password" />
        {/* Bots fill this in; people never see it. */}
        <div className="absolute -left-[9999px]" aria-hidden="true">
          <input name="website" tabIndex={-1} autoComplete="off" />
        </div>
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
        {pending ? "Sending…" : "Send my application"}
      </button>
      <p className="text-center text-xs text-text-2">
        HBI reviews every application. You&apos;ll get an email once you&apos;re approved.
      </p>
      <p className="mt-auto text-center text-[13px] text-text-2">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-accent">
          Sign in
        </Link>
      </p>
    </form>
  );
}
