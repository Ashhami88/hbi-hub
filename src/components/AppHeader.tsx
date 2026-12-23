import { brand } from "@/config/brand";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

/** Header used on every side: small logo, company label, the side's name, theme toggle. */
export function AppHeader({
  title,
  extra,
}: {
  title: string;
  extra?: React.ReactNode;
}) {
  return (
    <header className="flex items-center justify-between px-5 pt-[18px] pb-3">
      <div className="flex items-center gap-2.5">
        <Logo size={44} />
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-bold tracking-[1.4px]">
            {brand.headerLabel}
          </span>
          <span className="text-xl font-extrabold">{title}</span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {extra}
        <ThemeToggle />
      </div>
    </header>
  );
}
