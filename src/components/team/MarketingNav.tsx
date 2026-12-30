import Link from "next/link";

const items = [
  { href: "/team/marketing", label: "Overview" },
  { href: "/team/marketing/campaigns", label: "Campaigns" },
  { href: "/team/marketing/calendar", label: "Content Calendar" },
  { href: "/team/marketing/tasks", label: "Tasks" },
  { href: "/team/leads", label: "Leads" },
];

/** Links between the Marketing screens. */
export function MarketingNav({ current }: { current: string }) {
  return (
    <nav className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={`rounded-full border px-3.5 py-1.5 text-[12px] font-extrabold ${
            i.href === current ? "border-accent bg-accent text-bg" : "border-border text-text-2"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
