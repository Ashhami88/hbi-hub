"use client";

import { useActionState } from "react";
import { savePropertyFinancials, type ActionState } from "@/app/owner/actions";
import type { PropertyFinancials } from "@/lib/financials";
import { cardClass, primaryButton } from "./styles";

const dollars = (c: number | null | undefined) => (c === null || c === undefined ? "" : String(c / 100));
const input = "h-11 w-full rounded-xl border border-border bg-bg px-3 text-[15px]";

/** The owner's own numbers for one property. Blank means "not entered"; nothing is guessed. */
export function FinancialsForm({ propertyId, fin }: { propertyId: string; fin: PropertyFinancials | null }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(savePropertyFinancials, {});
  const field = (label: string, name: string, value: string, hint?: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] font-bold">{label}</span>
      <input name={name} defaultValue={value} inputMode="decimal" placeholder="Leave blank if unknown" className={input} />
      {hint && <span className="text-[11px] text-text-3">{hint}</span>}
    </label>
  );
  return (
    <form action={action} className={`${cardClass} gap-4`}>
      <input type="hidden" name="propertyId" value={propertyId} />
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-extrabold">Your numbers</h2>
        <span className="text-xs text-text-2">Only you can see these. HBI shows them exactly as you enter them, with the date and source.</span>
      </div>
      {field("Estimated value ($)", "value", dollars(fin?.est_value_cents))}
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-bold">Value is from (date)</span>
        <input type="date" name="valueAsOf" defaultValue={fin?.est_value_as_of ?? ""} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-bold">Where the value came from</span>
        <input name="source" defaultValue={fin?.est_value_source ?? "Owner entered"} maxLength={120} className={input} />
        <span className="text-[11px] text-text-3">For example: appraisal, county assessment, your own estimate.</span>
      </label>
      {field("Mortgage balance ($)", "mortgage", dollars(fin?.mortgage_balance_cents))}
      {field("Purchase price ($)", "purchase", dollars(fin?.purchase_price_cents))}
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-bold">Purchase date</span>
        <input type="date" name="purchaseDate" defaultValue={fin?.purchase_date ?? ""} className={input} />
      </label>
      {field("Other costs per year ($)", "other", dollars(fin?.other_costs_yearly_cents), "Taxes, insurance and anything else besides repairs.")}
      {state.error && <span className="text-sm font-bold text-warn">{state.error}</span>}
      {state.done && <span className="text-sm font-bold text-good-text">{state.done}</span>}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : "Save my numbers"}
      </button>
    </form>
  );
}
