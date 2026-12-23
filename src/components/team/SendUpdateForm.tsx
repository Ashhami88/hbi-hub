"use client";

import { useState, useTransition } from "react";
import {
  countRecipients,
  sendUpdate,
  type Audience,
  type Target,
  type UpdateKind,
} from "@/app/team/updates/actions";

export type Choice = { id: string; label: string };

const kinds: { id: UpdateKind; label: string }[] = [
  { id: "announcement", label: "Announcement" },
  { id: "notice", label: "Notice" },
  { id: "form", label: "Form to sign" },
];
const audiences: { id: Audience; label: string }[] = [
  { id: "everyone", label: "Everyone" },
  { id: "property", label: "A building" },
  { id: "unit", label: "One unit" },
];
const input = "h-12 rounded-xl border border-border bg-bg px-3 text-[15px]";

function Chips<T extends string>({
  name,
  options,
  value,
  onPick,
}: {
  name: string;
  options: { id: T; label: string }[];
  value: T;
  onPick: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={name}
      className="grid grid-cols-3 gap-[5px]"
    >
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(o.id)}
            className={`flex h-11 items-center justify-center whitespace-nowrap rounded-full border px-1 text-[11px] font-bold min-[400px]:text-xs ${
              on
                ? "border-accent bg-text text-bg"
                : "border-border bg-surface text-text"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Send an update (spec 3.6). Asks "Send to N residents?" first, because sent updates can't be changed. */
export function SendUpdateForm({
  properties,
  units,
}: {
  properties: Choice[];
  units: Choice[];
}) {
  const [t, setT] = useState<Target>({
    kind: "announcement",
    audience: "everyone",
    propertyId: "",
    unitId: "",
    title: "",
    body: "",
  });
  const [confirm, setConfirm] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [sentNote, setSentNote] = useState("");
  const [busy, start] = useTransition();
  const set = (patch: Partial<Target>) => {
    setT({ ...t, ...patch });
    setConfirm(null);
    setError("");
    setSentNote("");
  };
  const word = kinds.find((k) => k.id === t.kind)!.label.toLowerCase();

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[13px] font-bold">What are you sending?</span>
      <Chips
        name="What are you sending?"
        options={kinds}
        value={t.kind}
        onPick={(kind) => set({ kind })}
      />
      <span className="text-[13px] font-bold">Who gets it?</span>
      <Chips
        name="Who gets it?"
        options={audiences}
        value={t.audience}
        onPick={(audience) => set({ audience })}
      />
      {t.audience === "property" && (
        <select
          aria-label="Building"
          value={t.propertyId}
          onChange={(e) => set({ propertyId: e.target.value })}
          className={input}
        >
          <option value="" disabled>
            Pick a building
          </option>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      )}
      {t.audience === "unit" && (
        <select
          aria-label="Unit"
          value={t.unitId}
          onChange={(e) => set({ unitId: e.target.value })}
          className={input}
        >
          <option value="" disabled>
            Pick a unit
          </option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
      )}
      <span className="text-xs text-text-2">
        {t.kind === "announcement" &&
          t.audience === "everyone" &&
          "Announcements to everyone also show on each resident's Home screen. "}
        {t.kind === "notice" &&
          "Notices ask residents to tap Got it. For a visit inside homes, send it at least 24 hours ahead. "}
        {t.kind === "form" &&
          "Residents read it, check the box and type their full name to sign. Use real wording only after HBI's attorney approves it. "}
        Email isn&apos;t connected yet, so this shows in the app only.
      </span>

      <label htmlFor="up-title" className="text-[13px] font-bold">
        Title
      </label>
      <input
        id="up-title"
        value={t.title}
        maxLength={120}
        onChange={(e) => set({ title: e.target.value })}
        className={input}
      />
      <label htmlFor="up-body" className="text-[13px] font-bold">
        Message
      </label>
      <textarea
        id="up-body"
        value={t.body}
        maxLength={8000}
        rows={5}
        onChange={(e) => set({ body: e.target.value })}
        className="rounded-xl border border-border bg-bg p-3 text-[15px]"
      />

      {error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {error}
        </p>
      )}
      {sentNote && (
        <p className="text-[13px] font-bold text-good-text">{sentNote}</p>
      )}

      {confirm === null ? (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            start(async () => {
              const r = await countRecipients(t);
              if (r.error) setError(r.error);
              else setConfirm(r.recipients ?? 0);
            })
          }
          className="glow h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
        >
          {busy ? "Checking…" : "Send"}
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl border border-accent p-3">
          <span className="text-[13px] font-bold">
            Send this {word} to {confirm}{" "}
            {confirm === 1 ? "resident" : "residents"}?
          </span>
          <span className="text-xs text-text-2">
            {confirm === 0
              ? "Nobody with an account lives there yet. It will show for anyone who signs up later. "
              : ""}
            Once sent, it can&apos;t be changed or taken back.
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                start(async () => {
                  const r = await sendUpdate(t);
                  if (r.error) {
                    setError(r.error);
                    setConfirm(null);
                  } else {
                    setT({ ...t, title: "", body: "" });
                    setConfirm(null);
                    setSentNote(`Sent. It's at the top of the Sent list.`);
                  }
                })
              }
              className="h-11 rounded-xl bg-text text-sm font-extrabold text-bg disabled:opacity-60"
            >
              {busy ? "Sending…" : "Yes, send it"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirm(null)}
              className="h-11 rounded-xl border border-border bg-bg text-sm font-bold"
            >
              Not yet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
