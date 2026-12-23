/** A job or block number, small and steady, so people can say "J-1042" to each other. */
export function RefNo({ value }: { value: string }) {
  if (!value) return null;
  return (
    <span className="shrink-0 rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-text-2">
      {value}
    </span>
  );
}
