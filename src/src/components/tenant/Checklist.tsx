"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { checklistStep } from "@/app/tenant/actions";
import { brand } from "@/config/brand";

type Step = "details" | "notices" | "emergency";

/**
 * Startup checklist (spec 3.8 item 3): confirm details, choose notices, see
 * the emergency number. "Add a payment method" waits while rent stays in Hemlane.
 */
export function Checklist({
  done,
  details,
}: {
  done: Record<Step, boolean>;
  details: {
    name: string;
    email: string;
    home: string;
    rent: string;
    due: string;
  };
}) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const run = (step: Parameters<typeof checklistStep>[0]) =>
    start(async () => {
      const r = await checklistStep(step);
      setError(r.error ?? "");
    });

  const box = (on: boolean, n: number) => (
    <span
      aria-hidden
      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
        on ? "bg-good text-bg" : "border border-border text-text-2"
      }`}
    >
      {on ? <Check size={15} strokeWidth={3} /> : n}
    </span>
  );
  const card =
    "flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4";
  const primary =
    "h-11 rounded-xl bg-text text-sm font-extrabold text-bg disabled:opacity-60";
  const secondary =
    "h-11 rounded-xl border border-border bg-bg text-sm font-bold disabled:opacity-60";

  return (
    <div className="flex flex-col gap-3">
      <section className={card} aria-label="Step 1, confirm your details">
        <div className="flex items-center gap-2.5">
          {box(done.details, 1)}
          <span className="text-[15px] font-extrabold">
            Confirm your details
          </span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
          <dt className="text-text-2">Name</dt>
          <dd>{details.name}</dd>
          <dt className="text-text-2">Email</dt>
          <dd className="break-all">{details.email}</dd>
          <dt className="text-text-2">Home</dt>
          <dd>{details.home}</dd>
          <dt className="text-text-2">Rent</dt>
          <dd>
            {details.rent} a month, due on day {details.due}
          </dd>
        </dl>
        {done.details ? (
          <span className="text-[13px] font-bold text-good-text">
            Confirmed
          </span>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => run("details")}
              className={primary}
            >
              These are right
            </button>
            <span className="text-xs text-text-2">
              Something wrong? Tell HBI and they&apos;ll fix it.
            </span>
          </>
        )}
      </section>

      <section className={card} aria-label="Step 2, official notices">
        <div className="flex items-center gap-2.5">
          {box(done.notices, 2)}
          <span className="text-[15px] font-extrabold">Official notices</span>
        </div>
        <span className="text-[13px] text-text-2">
          Notices like a visit with 24-hour notice always show in the app. Do
          you also want a copy by email?
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => run("notices_email_on")}
            className={primary}
          >
            Yes, email me too
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run("notices_email_off")}
            className={secondary}
          >
            App only
          </button>
        </div>
        {done.notices && (
          <span className="text-[13px] font-bold text-good-text">
            Saved. You can change this in Updates.
          </span>
        )}
      </section>

      <section className={card} aria-label="Step 3, emergency number">
        <div className="flex items-center gap-2.5">
          {box(done.emergency, 3)}
          <span className="text-[15px] font-extrabold">Emergency number</span>
        </div>
        <span className="text-[13px] leading-normal">
          Fire or gas smell: get out, then call 911 or the utility first. For
          burst pipes, no heat or a broken lock, call the HBI emergency line:{" "}
          <strong>{brand.emergencyPhone ?? "number coming soon"}</strong>.
          It&apos;s always on your Home screen under Emergency.
        </span>
        {done.emergency ? (
          <span className="text-[13px] font-bold text-good-text">Got it</span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => run("emergency")}
            className={primary}
          >
            I&apos;ve seen it
          </button>
        )}
      </section>

      <p className="text-xs text-text-2">
        Rent stays in Hemlane for now, so there&apos;s no payment method to add
        here.
      </p>
      {error && (
        <p role="alert" className="text-sm font-semibold text-warn">
          {error}
        </p>
      )}
    </div>
  );
}
