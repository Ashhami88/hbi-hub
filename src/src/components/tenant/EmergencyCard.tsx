"use client";

import { useState } from "react";
import { brand } from "@/config/brand";
import { CardLabel, tenantCard } from "./bits";

/** Emergency card (spec 3.4 item 7). The number is a placeholder until the founder gives it. */
export function EmergencyCard() {
  const [open, setOpen] = useState(false);
  const phone = brand.emergencyPhone;
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={tenantCard}
      >
        <CardLabel>EMERGENCY</CardLabel>
        <span className="text-[15px] font-extrabold">Call HBI</span>
        <span className="text-[13px] text-text-2">
          Fire or gas: call 911 first
        </span>
      </button>
      {open && (
        <div className="flex shrink-0 flex-col gap-3 rounded-[14px] border border-[#DC2626] p-3.5 text-[13px] leading-normal">
          <p>
            Fire or gas smell: get out, then call 911 or the utility first. For
            burst pipes, no heat or a broken lock, call the HBI emergency line.
          </p>
          {phone ? (
            <a
              href={`tel:${phone}`}
              className="flex h-12 items-center justify-center rounded-xl bg-text text-[15px] font-extrabold text-bg"
            >
              Call HBI now
            </a>
          ) : (
            <p className="font-bold text-text-2">
              The HBI emergency number is coming soon.
            </p>
          )}
        </div>
      )}
    </>
  );
}
