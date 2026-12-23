/**
 * Permanent reference numbers (founder, 2026-12-18): the same number means the same job or block.
 * Jobs start at J-1001, showing blocks at S-0101.
 */
export const jobNo = (n: number | null | undefined) => (n ? `J-${n}` : "");
export const blockNo = (n: number | null | undefined) =>
  n ? `S-${String(n).padStart(4, "0")}` : "";
