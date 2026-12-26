"use client";

import { useState } from "react";

/** Keeps extra items out of sight until the owner taps "View all N". */
export function ViewAll({
  count,
  children,
}: {
  count: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (count <= 0) return null;
  return (
    <>
      {open && children}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="self-end px-1 py-1 text-[13px] font-bold text-accent"
      >
        {open ? "Show less" : `View all ${count + 1} ›`}
      </button>
    </>
  );
}
