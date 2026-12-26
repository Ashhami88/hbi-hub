import { brand } from "@/config/brand";
import { GoldMark } from "./GoldMark";
import { Logo } from "./Logo";
import { Skyline } from "./Skyline";
import { ThemeToggle } from "./ThemeToggle";

/** Header used on every side: small logo, company label, the side's name, theme toggle. */
export function AppHeader({
  title,
  extra,
  hub = false,
  showTheme = true,
  skylineSrc,
}: {
  title: string;
  extra?: React.ReactNode;
  /** The HBI Hub Reimagined look: gold mark, "HBI Hub" and a skyline strip. */
  hub?: boolean;
  /** The sun/moon switch. The Owner home keeps it in Settings instead. */
  showTheme?: boolean;
  /** A night-skyline photo for the strip under the header (Owner). Falls back to the drawn skyline. */
  skylineSrc?: string;
}) {
  if (hub) {
    return (
      <header className="relative">
        <div className="flex items-center justify-between px-5 pt-[18px] pb-1">
          <div className="flex items-center gap-2.5">
            <GoldMark width={40} />
            <div className="flex flex-col gap-0.5">
              <span className="text-xl leading-none font-extrabold">
                HBI <span className="text-accent italic">Hub</span>
              </span>
              <span className="text-[10px] font-semibold tracking-[3px] text-text-2">
                {title.toUpperCase()}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {extra}
            {showTheme && <ThemeToggle />}
          </div>
        </div>
        <div className="night-only">
          {skylineSrc ? (
            <div
              aria-hidden
              className="h-[96px] w-full bg-cover bg-center"
              style={{
                backgroundImage: `linear-gradient(to bottom, rgba(7,11,20,0) 55%, #070b14 100%), url(${skylineSrc})`,
              }}
            />
          ) : (
            <div className="opacity-70">
              <Skyline />
            </div>
          )}
        </div>
      </header>
    );
  }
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
