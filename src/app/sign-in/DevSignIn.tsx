"use client";

import { useActionState } from "react";
import { ChevronDown } from "lucide-react";
import { devSignIn, type DevState } from "./dev-actions";

const buttons = [
  { role: "owner", label: "Test owner" },
  { role: "pro", label: "Test pro" },
  { role: "tenant", label: "Test tenant" },
  { role: "agent", label: "Test agent" },
  { role: "team", label: "Team: Admin" },
  { role: "team-ops", label: "Team: Operations" },
  { role: "team-leasing", label: "Team: Leasing" },
  { role: "team-books", label: "Team: Bookkeeper" },
];

/** Shown only in development and on the staging test copy (see sign-in/page.tsx). Never part of the real app. */
export function DevSignIn() {
  const [state, action, pending] = useActionState<DevState, FormData>(
    devSignIn,
    {},
  );
  return (
    <form
      action={action}
      className="flex flex-col gap-2 rounded-2xl border border-dashed border-warn p-3"
    >
      <span className="text-[11px] font-bold tracking-[1.2px] text-warn">
        TEST COPY ONLY · FAKE TEST ACCOUNTS
      </span>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <label htmlFor="dev-role" className="sr-only">
            Test account
          </label>
          <select
            id="dev-role"
            name="role"
            defaultValue="owner"
            disabled={pending}
            className="h-11 w-full appearance-none rounded-xl border border-border bg-surface pr-10 pl-3.5 text-sm font-bold text-text disabled:opacity-60"
          >
            {buttons.map((b) => (
              <option key={b.role} value={b.role}>
                {b.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-text-2"
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-xl bg-text px-5 text-sm font-bold text-bg disabled:opacity-60"
        >
          Sign in
        </button>
      </div>
      {pending && <span className="text-xs text-text-2">Signing in…</span>}
      {state.error && (
        <span role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </span>
      )}
    </form>
  );
}
