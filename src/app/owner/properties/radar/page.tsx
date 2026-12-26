import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { ViewPills } from "@/components/owner/PropertiesTop";
import { MarketRadar } from "@/components/owner/MarketRadar";
import { INSIGHTS_CHECKED_ON, insights, metrics } from "@/config/market-insights";
import { getOwnerProperties } from "@/lib/owner-data";
import { nearMyProperties, zipOf } from "@/lib/radar";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Radar />
    </Suspense>
  );
}

async function Radar() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const props = await getOwnerProperties();
  const zips = props.map((p) => zipOf(p.address)).filter((z): z is string => !!z);
  const near = [...nearMyProperties(insights, zips)];
  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-extrabold tracking-[0.2em] text-accent">MARKET RADAR</span>
        <h1 className="text-[26px] leading-tight font-extrabold">
          What is changing <em className="text-accent">around you</em>
        </h1>
        <p className="text-[13px] text-text-2">Baltimore-area projects and market numbers, each with a source and a date.</p>
      </div>
      <ViewPills active="radar" />
      <MarketRadar items={insights} metrics={metrics} nearIds={near} checkedOn={INSIGHTS_CHECKED_ON} />
    </div>
  );
}
