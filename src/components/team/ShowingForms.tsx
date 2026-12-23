"use client";

import { useActionState, useState, useTransition } from "react";
import {
  cancelBlock,
  makeBlock,
  type BlockState,
} from "@/app/team/showings/actions";
import { blockDay, blockTime, showingDefaults } from "@/config/showings";
import { blockNo } from "@/config/refs";

export type Place = {
  id: string;
  name: string;
  units: { id: string; label: string }[];
};
const input =
  "h-12 w-full rounded-xl border border-border bg-bg px-3 text-[15px]";
const label = "text-[13px] font-bold";

/** Make a showing block (Admin and Leasing). */
export function MakeBlockForm({
  places,
  today,
}: {
  places: Place[];
  today: string;
}) {
  const [state, action, pending] = useActionState<BlockState, FormData>(
    makeBlock,
    {},
  );
  const [property, setProperty] = useState("");
  const [bonus, setBonus] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const units = places.find((p) => p.id === property)?.units ?? [];

  return (
    <form
      key={formKey}
      action={action}
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <span className="text-[15px] font-extrabold">Make a showing block</span>
      <label htmlFor="sb-property" className={label}>
        Property
      </label>
      <select
        id="sb-property"
        name="property"
        value={property}
        onChange={(e) => setProperty(e.target.value)}
        className={input}
      >
        <option value="" disabled>
          Pick a property
        </option>
        {places.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {units.length > 0 && (
        <>
          <label htmlFor="sb-unit" className={label}>
            Unit (optional)
          </label>
          <select id="sb-unit" name="unit" defaultValue="" className={input}>
            <option value="">The whole property</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </>
      )}
      <label htmlFor="sb-date" className={label}>
        Date
      </label>
      <input
        id="sb-date"
        name="date"
        type="date"
        min={today}
        className={input}
      />
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sb-start" className={label}>
            Starts
          </label>
          <input
            id="sb-start"
            name="start"
            type="time"
            step={900}
            defaultValue="10:00"
            className={input}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sb-end" className={label}>
            Ends
          </label>
          <input
            id="sb-end"
            name="end"
            type="time"
            step={900}
            defaultValue="12:00"
            className={input}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sb-spots" className={label}>
            Agent spots
          </label>
          <input
            id="sb-spots"
            name="spots"
            type="number"
            min={1}
            max={10}
            defaultValue={showingDefaults.spots}
            className={input}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sb-fee" className={label}>
            Fee if it rents ($)
          </label>
          <input
            id="sb-fee"
            name="fee"
            inputMode="decimal"
            defaultValue={showingDefaults.feeCents / 100}
            className={input}
          />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2.5 text-[13px] font-bold">
        <input
          type="checkbox"
          name="bonus"
          checked={bonus}
          onChange={(e) => setBonus(e.target.checked)}
          className="size-5 accent-[var(--color-accent)]"
        />
        Hard to rent: add a bonus
      </label>
      {bonus && (
        <input
          aria-label="Bonus ($)"
          name="bonusAmount"
          inputMode="decimal"
          defaultValue={showingDefaults.bonusCents / 100}
          className={input}
        />
      )}
      <label htmlFor="sb-note" className={label}>
        Note for agents (optional)
      </label>
      <input
        id="sb-note"
        name="note"
        maxLength={300}
        placeholder="Lockbox on the side door"
        className={input}
      />
      <span className="text-xs text-text-2">
        Fees are SAMPLE until real fees are set. Agents are paid only when a
        unit rents, through HBI&apos;s broker. Times are Baltimore time.
      </span>
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
      {state.made && !pending && (
        <p className="text-[13px] font-bold text-good-text">
          Block made. Agents can pick it now.
        </p>
      )}
      {state.overlap && !pending && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-2xl border border-warn bg-surface p-3.5"
        >
          <span className="text-[15px] font-bold text-warn">
            Already a block then
          </span>
          <span className="text-[13px] leading-snug text-text-2">
            Block {blockNo(state.overlap.blockNo)} is already set here for{" "}
            {blockDay(state.overlap.startsAt)},{" "}
            {blockTime(state.overlap.startsAt, state.overlap.endsAt)}. The same
            number means the same block, so agents won&apos;t be booked twice.
            Change the times above, or make a second one only if you really need
            more agents.
          </span>
          <button
            type="submit"
            name="anyway"
            value="1"
            className="h-11 rounded-xl border border-border text-sm font-bold"
          >
            Make a second block anyway
          </button>
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="glow h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
      >
        {pending ? "Making block…" : "Make block"}
      </button>
      {state.made && (
        <button
          type="button"
          onClick={() => setFormKey(formKey + 1)}
          className="text-xs font-semibold text-text-2"
        >
          Clear the form
        </button>
      )}
    </form>
  );
}

/** Cancel a block that hasn't started. Asks first, because agents who picked it lose it. */
export function CancelBlockButton({
  id,
  picked,
}: {
  id: string;
  picked: number;
}) {
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  if (!ask)
    return (
      <button
        type="button"
        onClick={() => setAsk(true)}
        className="h-10 self-start rounded-full border border-border bg-bg px-4 text-xs font-bold"
      >
        Cancel block
      </button>
    );
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-warn p-3">
      <span className="text-[13px] font-bold">
        Cancel this block?
        {picked > 0
          ? ` ${picked} ${picked === 1 ? "agent has" : "agents have"} picked it and will see it's cancelled.`
          : ""}
      </span>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            start(async () => {
              const r = await cancelBlock(id);
              if (r.error) setError(r.error);
            })
          }
          className="h-10 rounded-xl bg-text text-xs font-extrabold text-bg disabled:opacity-60"
        >
          {busy ? "Cancelling…" : "Yes, cancel it"}
        </button>
        <button
          type="button"
          onClick={() => setAsk(false)}
          className="h-10 rounded-xl border border-border bg-bg text-xs font-bold"
        >
          Keep it
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {error}
        </p>
      )}
    </div>
  );
}
