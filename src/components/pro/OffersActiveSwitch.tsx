import Link from "next/link";

/** Two clear sections under the Offers tab: new opportunities, and jobs the pro already accepted. */
export function OffersActiveSwitch({
  current,
  offers,
  active,
}: {
  current: "offers" | "active";
  offers: number;
  active: number;
}) {
  const item = (on: boolean) =>
    `flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold ${
      on ? "bg-accent text-black" : "text-text-2"
    }`;
  return (
    <nav
      aria-label="Offers or active jobs"
      className="flex gap-1 rounded-2xl border border-border bg-surface p-1"
    >
      <Link href="/pro" aria-current={current === "offers" ? "page" : undefined} className={item(current === "offers")}>
        Offers <span className="text-xs">({offers})</span>
      </Link>
      <Link href="/pro/active" aria-current={current === "active" ? "page" : undefined} className={item(current === "active")}>
        Active jobs <span className="text-xs">({active})</span>
      </Link>
    </nav>
  );
}
