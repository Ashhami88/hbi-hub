"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { requestPasswordReset, type FormState } from "@/app/auth-actions";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    requestPasswordReset,
    {},
  );
  return (
    <AuthScreen>
      <form action={action} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-extrabold">Reset your password</h2>
          <p className="text-[13px] text-text-2">
            Enter your email and we&apos;ll send you a link to make a new
            password.
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-[13px] font-bold">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="h-12 rounded-xl border border-border bg-surface px-3.5 text-[15px] placeholder:text-text-3 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
        {state.error && (
          <p role="alert" className="text-[13px] font-semibold text-warn">
            {state.error}
          </p>
        )}
        {state.message && (
          <p role="status" className="text-[13px] font-semibold text-good-text">
            {state.message}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="glow h-[54px] rounded-[14px] bg-text text-base font-extrabold text-bg disabled:opacity-60"
        >
          {pending ? "Sending…" : "Send reset link"}
        </button>
        <Link
          href="/sign-in"
          className="py-2 text-center text-sm font-semibold text-accent"
        >
          Back to sign in
        </Link>
      </form>
    </AuthScreen>
  );
}
