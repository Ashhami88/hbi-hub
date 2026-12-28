"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckCircle2, Flag, Route, UserCheck } from "lucide-react";
import {
  claimTicket,
  escalateTicket,
  resolveTicket,
  routeTicket,
} from "@/app/team/tickets/actions";

type TicketState = { error?: string; done?: boolean };

const input = "h-12 w-full rounded-xl border border-border bg-bg px-3 text-[15px]";

/** The Department dropdown above the list: reloads the page with ?dept=. */
export function TicketDepartmentSelect({
  options,
  value,
}: {
  options: { id: string; name: string }[];
  value: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="tk-dept" className="text-[13px] font-bold">
        Department
      </label>
      <select
        id="tk-dept"
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          if (e.target.value) next.set("dept", e.target.value);
          else next.delete("dept");
          router.push(`/team/tickets?${next.toString()}`);
        }}
        className={input}
      >
        <option value="">All departments</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Claim ticket and Escalate to Live Support. The database checks the department and who got there first. */
export function TicketButtons({
  source,
  id,
  claimed,
  showEscalate = false,
}: {
  source: string;
  id: string;
  claimed: boolean;
  showEscalate?: boolean;
}) {
  const [busy, start] = useTransition();
  const [state, setState] = useState<TicketState>({});
  const go = (fn: () => Promise<TicketState>) =>
    start(async () => setState(await fn()));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        {!claimed && (
          <button
            type="button"
            disabled={busy}
            onClick={() => go(() => claimTicket(source, id))}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-extrabold text-bg disabled:opacity-60"
          >
            <UserCheck aria-hidden size={18} /> {busy ? "Claiming…" : "Claim ticket"}
          </button>
        )}
        {showEscalate && (
          <button
            type="button"
            disabled={busy}
            onClick={() => go(() => escalateTicket(source, id))}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-warn px-4 text-[13px] font-extrabold text-warn disabled:opacity-60"
          >
            <Flag aria-hidden size={16} /> Escalate to Live Support
          </button>
        )}
      </div>
      {state.error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {state.error}
        </p>
      )}
    </div>
  );
}

/** Send to another department (Lead of this department, Admin, Full Access). */
export function RouteTicket({
  source,
  id,
  current,
  options,
}: {
  source: string;
  id: string;
  current: string;
  options: { id: string; name: string }[];
}) {
  const [dept, setDept] = useState(current);
  const [busy, start] = useTransition();
  const [state, setState] = useState<TicketState>({});
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="tk-route" className="text-[13px] font-bold">
        Send to department
      </label>
      <select id="tk-route" value={dept} onChange={(e) => setDept(e.target.value)} className={input}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={busy || dept === current}
        onClick={() => start(async () => setState(await routeTicket(source, id, dept)))}
        className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-[13px] font-bold disabled:opacity-50"
      >
        <Route aria-hidden size={16} /> {busy ? "Sending…" : "Change department"}
      </button>
      {state.error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {state.error}
        </p>
      )}
    </div>
  );
}

/** Marks a Live Support ticket resolved. The database checks who may. */
export function ResolveButton({ source, id, wide = false }: { source: string; id: string; wide?: boolean }) {
  const [busy, start] = useTransition();
  const [state, setState] = useState<TicketState>({});
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "w-full" : ""}`}>
      <button
        type="button"
        disabled={busy}
        onClick={() => start(async () => setState(await resolveTicket(source, id)))}
        className={`flex items-center justify-center gap-2 rounded-xl border border-good-text px-5 text-[14px] font-extrabold text-good-text disabled:opacity-60 ${wide ? "h-12" : "h-11"}`}
      >
        <CheckCircle2 aria-hidden size={17} /> {busy ? "Resolving…" : wide ? "Mark resolved" : "Resolved"}
      </button>
      {state.error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {state.error}
        </p>
      )}
    </div>
  );
}
