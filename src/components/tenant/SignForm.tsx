"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { signForm, type TenantState } from "@/app/tenant/actions";
import { bigButton } from "./bits";

/**
 * Typed-name e-signature (spec 3.4): check "I read this form…", type your full
 * name, Sign form. ATTORNEY: confirm before real forms.
 */
export function SignForm({
  updateId,
  fullName,
}: {
  updateId: string;
  fullName: string;
}) {
  const [state, action, pending] = useActionState<TenantState, FormData>(
    signForm,
    {},
  );
  const [agreed, setAgreed] = useState(false);
  const [name, setName] = useState("");

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="updateId" value={updateId} />
      <label className="flex shrink-0 cursor-pointer items-center gap-3 rounded-2xl border border-border bg-surface p-4">
        <input
          type="checkbox"
          name="agreed"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={`flex size-[22px] shrink-0 items-center justify-center rounded-md border border-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${
            agreed ? "bg-accent" : ""
          }`}
        >
          {agreed && <Check size={14} strokeWidth={3} className="text-bg" />}
        </span>
        <span className="text-[13px]">
          I read this form and agree to sign it electronically.
        </span>
      </label>

      <label htmlFor="sign-name" className="text-[13px] font-bold">
        Type your full name
      </label>
      <input
        id="sign-name"
        name="name"
        type="text"
        autoComplete="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={fullName}
        className="h-12 shrink-0 rounded-xl border border-border bg-surface px-3 text-base"
      />
      <span className="text-xs text-text-2">
        Type it exactly as it shows: {fullName}
      </span>

      {state.error && (
        <p role="alert" className="text-sm font-semibold text-warn">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !agreed || !name.trim()}
        className={bigButton}
      >
        {pending ? "Signing…" : "Sign form"}
      </button>
    </form>
  );
}
