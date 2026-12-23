import { isLate, type JobStatus, type TimingTier } from "@/config/repairs";

/** One property on the Today map (the database's map_properties()). */
export type MapProperty = {
  property_id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  open_job_ids: string[];
};

type PinJob = {
  id: string;
  title: string;
  status: JobStatus;
  tier: TimingTier;
  paid_at: string | null;
};

export type PinTone = "late" | "active" | "ok";

export type Pin = {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  tone: PinTone;
  chip: string;
  line: string;
};

/** The pin colours (spec: green on track, amber late, blue active job), as CSS colour tokens. */
export const pinColorVar: Record<PinTone, string> = {
  late: "--warn",
  active: "--accent",
  ok: "--good",
};

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * Colour and one-line status for each pin. Amber wins: a late job, or a job on hold
 * in a dispute. Then blue: a pro has the job or is on site. Otherwise green.
 * Late uses the same rule as Today's Late tile.
 */
export function toPins(
  props: MapProperty[],
  jobs: PinJob[],
  now = new Date(),
): Pin[] {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  return props.map((p) => {
    const open = p.open_job_ids
      .map((id) => byId.get(id))
      .filter((j): j is PinJob => !!j);
    const late = open.filter((j) => isLate(j, now));
    const held = open.filter((j) => j.status === "disputed");
    const onSite = open.filter((j) => j.status === "checked_in");
    const taken = open.filter((j) => j.status === "accepted");
    const base = {
      id: p.property_id,
      name: p.name,
      area: p.area,
      lat: p.lat,
      lng: p.lng,
    };
    if (late.length || held.length) {
      const parts = [
        late.length ? plural(late.length, "late job") : "",
        held.length ? `${plural(held.length, "job")} on hold` : "",
      ].filter(Boolean);
      return {
        ...base,
        tone: "late",
        chip: late.length ? "Late" : "On hold",
        line: parts.join(" · "),
      };
    }
    if (onSite.length || taken.length) {
      const j = onSite[0] ?? taken[0];
      return {
        ...base,
        tone: "active",
        chip: onSite.length ? "Pro on site" : "Pro booked",
        line: `${j.title}${open.length > 1 ? ` · ${plural(open.length - 1, "other open job")}` : ""}`,
      };
    }
    return {
      ...base,
      tone: "ok",
      chip: "On track",
      line: open.length
        ? `${plural(open.length, "open job")}, none late`
        : "No open jobs",
    };
  });
}
