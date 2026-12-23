/** Plain words for the team's own actions in Today's "Happening now" feed (spec 3.6). */
const words: Record<string, string> = {
  "job.pro_paid": "paid the pro",
  "job.owner_refunded": "refunded the owner",
  "job.payment_held": "held a payment",
  "job.on_my_way": "is on the way",
  "job.owner_reminded": "reminded the owner",
  "job.cancelled": "cancelled a job",
  "report.sent_to_owner": "sent a tenant report to the owner",
  "report.closed": "closed a tenant report",
  // Adding a resident also logs "resident.invited"; show it once.
  "resident.added": "added a resident and made their invite",
  "resident.invite_link": "made a new resident invite link",
  "update.sent": "sent an update to residents",
  "block.created": "made a showing block",
  "block.cancelled": "cancelled a showing block",
  "agent.invited": "invited a showing agent",
  "agent.license_checked": "checked a showing agent's license",
  "agent.license_unchecked": "undid a showing agent's license check",
  "team.invited": "invited a team member",
  "team.invite_link": "made a new team invite link",
};

/** "Taylor paid the pro", or null for actions the feed doesn't show. */
export function teamActionLine(
  action: string,
  actorName: string,
): string | null {
  const w = words[action];
  if (!w) return null;
  const first = actorName.split(" ")[0] || "The team";
  return `${first} ${w}`;
}
