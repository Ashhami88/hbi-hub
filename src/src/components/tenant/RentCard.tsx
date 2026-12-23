import { brand } from "@/config/brand";
import { nextDueDate } from "@/config/tenant";
import { formatCents } from "@/lib/money";
import { CardLabel, tenantCard } from "./bits";

/** Rent stays in Hemlane for now (OPEN_QUESTIONS 8), so no balance here. */
export function RentCard({
  rentCents,
  dueDay,
}: {
  rentCents: number;
  dueDay: number;
}) {
  return (
    <div className={tenantCard}>
      <CardLabel>RENT</CardLabel>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[30px] font-extrabold">
          {formatCents(rentCents)}
        </span>
        <span className="text-[13px] font-bold text-text-2">
          a month · due {nextDueDate(dueDay)}
        </span>
      </div>
      <a
        href={brand.rentPayUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="glow mt-1 flex h-[46px] items-center justify-center rounded-xl bg-text text-[15px] font-extrabold text-bg"
      >
        {brand.rentPayLabel}
      </a>
      <span className="text-xs text-text-2">
        Your balance and payment history are in Hemlane for now.
      </span>
    </div>
  );
}
