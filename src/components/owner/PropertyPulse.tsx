import { pulseCounts, pulseLines, type PulseJob } from "@/lib/pulse";

/**
 * Property Pulse: a calm status card built only from real repair counts.
 * Blue is reserved for this "intelligence" signal. No scores, no guesses.
 */
export function PropertyPulse({
  jobs,
  note,
  label = "PROPERTY PULSE",
}: {
  jobs: PulseJob[];
  note?: string;
  label?: string;
}) {
  const lines = pulseLines(pulseCounts(jobs));
  return (
    <section
      aria-label="Property Pulse"
      className="flex flex-col gap-1.5 rounded-2xl border border-signal bg-surface p-3.5"
    >
      <span className="flex items-center gap-2 text-[11px] font-extrabold tracking-[1.5px] text-signal">
        <span aria-hidden className="size-[7px] rounded-full bg-signal" />
        {label}
      </span>
      <ul className="flex flex-col gap-0.5 text-sm font-semibold leading-snug">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {note && <span className="text-xs text-text-2">{note}</span>}
    </section>
  );
}
