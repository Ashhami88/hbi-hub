"use client";

import { useActionState, useState, useTransition } from "react";
import {
  agentsForProperty,
  recordFee,
  type FeeState,
} from "@/app/team/showings/actions";
import type { Place } from "./ShowingForms";

const input =
  "h-12 w-full rounded-xl border border-border bg-bg px-3 text-[15px]";
const label = "text-[13px] font-bold";

/** Admin: "A unit rented". HBI picks the one agent who gets the SAMPLE fee (founder's decision D). */
export function RentedForm({
  places,
  today,
}: {
  places: Place[];
  today: string;
}) {
  const [state, action, pending] = useActionState<FeeState, FormData>(
    recordFee,
    {},
  );
  const [open, setOpen] = useState(false);
  const [property, setProperty] = useState("");
  const [agents, setAgents] = useState<
    { agent_id: string; full_name: string; fee_cents: number }[] | null
  >(null);
  const [fee, setFee] = useState("");
  const [loading, start] = useTransition();
  const units = places.find((p) => p.id === property)?.units ?? [];

  const pickProperty = (id: string) => {
    setProperty(id);
    setAgents(null);
    start(async () => {
      const r = await agentsForProperty(id);
      setAgents(r.agents);
      setFee(r.agents[0] ? String(r.agents[0].fee_cents / 100) : "");
    });
  };

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-12 rounded-xl border border-border bg-surface text-[15px] font-bold"
      >
        A unit rented: record the agent&apos;s fee
      </button>
    );
  return (
    <form
      action={action}
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <span className="text-[15px] font-extrabold">A unit rented</span>
      <span className="text-xs text-text-2">
        Records the leasing fee as SAMPLE. Nothing is paid here; payouts go
        through HBI&apos;s broker.
      </span>
      <label htmlFor="rf-property" className={label}>
        Property
      </label>
      <select
        id="rf-property"
        name="property"
        value={property}
        onChange={(e) => pickProperty(e.target.value)}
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
          <label htmlFor="rf-unit" className={label}>
            Unit
          </label>
          <select
            id="rf-unit"
            name="unit"
            defaultValue={units[0].id}
            className={input}
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </>
      )}
      {property && (
        <>
          <label htmlFor="rf-agent" className={label}>
            Agent who gets the fee
          </label>
          {loading || !agents ? (
            <span className="text-[13px] text-text-2">Finding agents…</span>
          ) : agents.length === 0 ? (
            <span className="text-[13px] text-warn">
              No agent has done a showing block here in the last 120 days.
              Blocks count once they start.
            </span>
          ) : (
            <select
              id="rf-agent"
              name="agent"
              defaultValue={agents[0].agent_id}
              onChange={(e) => {
                const a = agents.find((x) => x.agent_id === e.target.value);
                if (a) setFee(String(a.fee_cents / 100));
              }}
              className={input}
            >
              {agents.map((a) => (
                <option key={a.agent_id} value={a.agent_id}>
                  {a.full_name}
                </option>
              ))}
            </select>
          )}
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rf-signed" className={label}>
            Lease signed
          </label>
          <input
            id="rf-signed"
            name="signed"
            type="date"
            max={today}
            className={input}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rf-cleared" className={label}>
            First rent cleared
          </label>
          <input
            id="rf-cleared"
            name="cleared"
            type="date"
            max={today}
            className={input}
          />
        </div>
      </div>
      <label htmlFor="rf-fee" className={label}>
        Fee ($, SAMPLE)
      </label>
      <input
        id="rf-fee"
        name="fee"
        inputMode="decimal"
        value={fee}
        onChange={(e) => setFee(e.target.value)}
        className={input}
      />
      <input
        aria-label="Note (optional)"
        name="note"
        maxLength={300}
        placeholder="Note (optional)"
        className={input}
      />
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
      {state.done && !pending && (
        <p className="text-[13px] font-bold text-good-text">{state.done}</p>
      )}
      <span className="text-xs text-text-3">
        A recorded fee can&apos;t be edited or deleted. Check it before you
        save.
      </span>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="submit"
          disabled={pending || !agents?.length}
          className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
        >
          {pending ? "Recording…" : "Record fee"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
        >
          Close
        </button>
      </div>
    </form>
  );
}
