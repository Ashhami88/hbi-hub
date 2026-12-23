import Link from "next/link";
import type { Tone } from "@/config/tenant";

/** Small shared pieces for the tenant screens (look from prototype/Tenant.dc.html). */
export const tenantCard =
  "flex shrink-0 flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4 text-left";
export const bigButton =
  "glow flex h-[54px] shrink-0 items-center justify-center rounded-[14px] bg-text text-base font-extrabold text-bg disabled:opacity-60";

const toneText: Record<Tone, string> = {
  blue: "text-accent",
  green: "text-good-text",
  amber: "text-warn",
  neutral: "text-text-2",
};

export function CardLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-bold text-text-2">{children}</span>;
}

export function StatusText({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className={`shrink-0 text-[13px] font-bold ${toneText[tone]}`}>
      {label}
    </span>
  );
}

/** A whole card that opens another screen. */
export function CardLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={tenantCard}>
      {children}
    </Link>
  );
}

/** "New request" and "History" pills on the Repairs tab (prototype). */
export function RepairsPills({ active }: { active: "new" | "history" }) {
  const pill = (on: boolean) =>
    `flex h-10 flex-1 items-center justify-center rounded-full border text-[13px] font-bold ${
      on ? "border-text bg-text text-bg" : "border-border bg-surface text-text"
    }`;
  return (
    <nav aria-label="Repairs" className="grid grid-cols-2 gap-2">
      <Link
        href="/tenant/repairs/new"
        className={pill(active === "new")}
        aria-current={active === "new" ? "page" : undefined}
      >
        New request
      </Link>
      <Link
        href="/tenant/repairs"
        className={pill(active === "history")}
        aria-current={active === "history" ? "page" : undefined}
      >
        History
      </Link>
    </nav>
  );
}
