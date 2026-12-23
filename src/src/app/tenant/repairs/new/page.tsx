import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { ReportForm } from "@/components/tenant/ReportForm";
import { RepairsPills } from "@/components/tenant/bits";
import { finishedJobStatuses } from "@/config/tenant";
import { getTenantJobs } from "@/lib/tenant-data";

export default function Page({
  searchParams,
}: PageProps<"/tenant/repairs/new">) {
  return (
    <Suspense fallback={<Loading />}>
      <NewReport searchParams={searchParams} />
    </Suspense>
  );
}

async function NewReport({
  searchParams,
}: Pick<PageProps<"/tenant/repairs/new">, "searchParams">) {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const { again } = await searchParams;
  // "This problem came back": only an earlier finished job on this tenant's unit.
  const earlier =
    typeof again === "string"
      ? (await getTenantJobs()).find(
          (j) => j.job_id === again && finishedJobStatuses.includes(j.status),
        )
      : undefined;

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <RepairsPills active="new" />
      <ReportForm
        key={earlier?.job_id ?? "new"}
        again={
          earlier ? { jobId: earlier.job_id, title: earlier.title } : undefined
        }
      />
    </div>
  );
}
