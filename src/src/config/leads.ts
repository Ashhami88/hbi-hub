/** Words and timing for the Leads list (docs/plans/lead-alerts.md). */

export type LeadStage =
  | "nurturing"
  | "needs_person"
  | "claimed"
  | "showing_booked"
  | "closed";

export const leadStageLabels: Record<LeadStage, string> = {
  nurturing: "Being nurtured",
  needs_person: "Needs a person",
  claimed: "Claimed",
  showing_booked: "Showing booked",
  closed: "Closed",
};

export const leadOutcomeLabels: Record<string, string> = {
  showing_booked: "Showing booked",
  no_answer: "No answer",
  not_a_fit: "Not a fit",
  closed: "Closed",
};

const minutesBetween = (from: Date, to: Date) =>
  Math.round((to.getTime() - from.getTime()) / 60_000);

/** "45 min", "1 hr 5 min" */
export function minutesText(m: number) {
  const a = Math.abs(m);
  if (a < 60) return `${a} min`;
  const h = Math.floor(a / 60);
  const r = a % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}

/** The one line under a lead that says what the clock is doing. */
export function leadClock(
  lead: { stage: LeadStage; needs_person_at: string; call_by: string },
  now: Date = new Date(),
): { text: string; late: boolean } | null {
  if (lead.stage === "nurturing") {
    const left = Math.max(minutesBetween(now, new Date(lead.needs_person_at)), 0);
    return {
      text: `Hemlane is following up. Comes to the team in ${minutesText(left)} if no showing is booked.`,
      late: false,
    };
  }
  if (lead.stage === "needs_person") {
    const left = minutesBetween(now, new Date(lead.call_by));
    return left >= 0
      ? { text: `Claim and call within ${minutesText(left)}.`, late: false }
      : { text: `Late: nobody has claimed this for ${minutesText(left)} past the 15 minutes.`, late: true };
  }
  return null;
}
