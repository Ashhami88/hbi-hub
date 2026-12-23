"use client";

import { useActionState, useState, useTransition } from "react";
import {
  addResident,
  newInviteLink,
  type ResidentState,
} from "@/app/team/residents/actions";

const input = "h-12 rounded-xl border border-border bg-bg px-3 text-[15px]";

export type UnitChoice = { id: string; label: string };

/** Shows a single-use invite link with a Copy button. Email isn't connected yet. */
export function InviteLinkBox({ link, name }: { link: string; name?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-good bg-good/10 p-3">
      <span className="text-[13px] font-bold text-good-text">
        Invite link for {name ?? "the resident"}
      </span>
      <span className="text-xs text-text-2">
        Single use and personal. Send it to them yourself for now (text or
        email); HBI Hub emails it once email is connected.
      </span>
      <input
        readOnly
        value={link}
        aria-label="Invite link"
        onFocus={(e) => e.target.select()}
        className="h-10 rounded-lg border border-border bg-bg px-2 text-xs"
      />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopied(true);
        }}
        className="h-11 rounded-xl bg-text text-sm font-extrabold text-bg"
      >
        {copied ? "Copied" : "Copy invite link"}
      </button>
    </div>
  );
}

/** Add a resident (spec 3.6): full name, email, property and unit, monthly rent, due day, then Send invite. */
export function AddResidentForm({ units }: { units: UnitChoice[] }) {
  const [state, action, pending] = useActionState<ResidentState, FormData>(
    addResident,
    {},
  );
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glow h-[50px] rounded-[14px] bg-text text-[15px] font-extrabold text-bg"
      >
        + Add a resident
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-extrabold">Add a resident</span>
      {state.link ? (
        <>
          <InviteLinkBox link={state.link} name={state.name} />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-11 rounded-xl border border-border bg-bg text-sm font-bold"
          >
            Done
          </button>
        </>
      ) : (
        <form action={action} className="flex flex-col gap-2.5">
          <label htmlFor="res-name" className="text-[13px] font-bold">
            Full name
          </label>
          <input
            id="res-name"
            name="name"
            autoComplete="off"
            className={input}
            placeholder="Use fake names until launch"
          />
          <label htmlFor="res-email" className="text-[13px] font-bold">
            Email
          </label>
          <input
            id="res-email"
            name="email"
            type="email"
            autoComplete="off"
            className={input}
            placeholder="name@example.com"
          />
          <label htmlFor="res-unit" className="text-[13px] font-bold">
            Property and unit
          </label>
          <select id="res-unit" name="unit" defaultValue="" className={input}>
            <option value="" disabled>
              Pick one
            </option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="res-rent" className="text-[13px] font-bold">
                Monthly rent ($)
              </label>
              <input
                id="res-rent"
                name="rent"
                inputMode="decimal"
                className={input}
                placeholder="1300"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="res-due" className="text-[13px] font-bold">
                Due day
              </label>
              <select
                id="res-due"
                name="due"
                defaultValue="1"
                className={input}
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {state.error && (
            <p role="alert" className="text-[13px] font-semibold text-warn">
              {state.error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
            >
              {pending ? "Making invite…" : "Send invite"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setOpen(false)}
              className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/** "Resend invite": a fresh single-use link. */
export function NewLinkButton({ residentId }: { residentId: string }) {
  const [state, setState] = useState<ResidentState>({});
  const [busy, start] = useTransition();
  if (state.link) return <InviteLinkBox link={state.link} name={state.name} />;
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          start(async () => setState(await newInviteLink(residentId)))
        }
        className="h-10 self-start rounded-full border border-border bg-bg px-4 text-xs font-bold disabled:opacity-60"
      >
        {busy ? "Making link…" : "Resend invite"}
      </button>
      {state.error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {state.error}
        </p>
      )}
    </div>
  );
}
