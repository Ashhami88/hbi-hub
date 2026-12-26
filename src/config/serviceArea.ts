/**
 * Service Area Match: does an opportunity's general area fall inside the
 * areas a pro typed into their own profile? Text only. No device location,
 * no GPS, no distances.
 *
 * Built so it can grow later: callers use `serviceAreaMatch()` and render the
 * `status`. A distance or location-based matcher can be added as another
 * `AreaMatcher` without touching the screens (needs the privacy and legal
 * decision first).
 */
export type AreaMatchStatus =
  | "within"
  | "outside"
  | "not_configured"
  /** The opportunity has no general area on it: show nothing. */
  | "unknown";

export type AreaMatch = { status: AreaMatchStatus };

export type AreaMatcher = (proAreas: string[], jobArea: string) => AreaMatchStatus;

export const areaMatchLabel: Record<Exclude<AreaMatchStatus, "unknown">, string> = {
  within: "Within your service area",
  outside: "Outside your service area",
  not_configured: "Service area not configured",
};

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "Towson, Parkville; Baltimore City" becomes three separate areas. */
export function parseServiceAreas(raw: string | null | undefined): string[] {
  return (raw ?? "")
    .split(/[,;\n|/]+/)
    .map(clean)
    .filter(Boolean);
}

/** A pro area matches when it is the same as, or sits inside, the job's area words (and the reverse). */
export const textMatcher: AreaMatcher = (proAreas, jobArea) => {
  const job = clean(jobArea);
  const jobParts = job.split(/\s+/);
  const has = (hay: string[], needle: string[]) =>
    needle.length > 0 &&
    hay.some((_, i) => needle.every((w, j) => hay[i + j] === w));
  const hit = proAreas.some((a) => {
    const aParts = a.split(" ");
    return a === job || has(jobParts, aParts) || has(aParts, jobParts);
  });
  return hit ? "within" : "outside";
};

export function serviceAreaMatch(
  proServiceArea: string | null | undefined,
  jobArea: string | null | undefined,
  matcher: AreaMatcher = textMatcher,
): AreaMatch {
  const pro = parseServiceAreas(proServiceArea);
  if (pro.length === 0) return { status: "not_configured" };
  if (!clean(jobArea ?? "")) return { status: "unknown" };
  return { status: matcher(pro, jobArea ?? "") };
}
