import "server-only";
import { createClient } from "@/lib/supabase/server";

export type JobPhoto = { kind: "before" | "after"; url: string | null };

/**
 * Short-lived links (1 hour) to jobs' before and after photos in private
 * storage. Runs as the signed-in person, so the storage rules decide: only
 * that job's owner, its pro and the HBI team get links.
 */
export async function getJobPhotos(
  jobIds: string[],
): Promise<Record<string, JobPhoto[]>> {
  if (jobIds.length === 0) return {};
  const db = await createClient();
  const { data } = await db
    .from("job_photos")
    .select("job_id, kind, storage_path")
    .in("job_id", jobIds)
    .in("kind", ["before", "after"])
    .order("created_at");
  const rows = data ?? [];
  const signed = rows.length
    ? await db.storage.from("job-photos").createSignedUrls(
        rows.map((r) => r.storage_path),
        3600,
      )
    : { data: [] };
  const urls = new Map(
    (signed.data ?? []).map((s) => [s.path, s.error ? null : s.signedUrl]),
  );
  const out: Record<string, JobPhoto[]> = {};
  for (const r of rows) {
    (out[r.job_id] ??= []).push({
      kind: r.kind,
      url: urls.get(r.storage_path) ?? null,
    });
  }
  return out;
}

/** The newest photo of each kind (a retake replaces the earlier one on screen). */
export function latestByKind(
  photos: JobPhoto[] = [],
): Partial<Record<JobPhoto["kind"], JobPhoto>> {
  const out: Partial<Record<JobPhoto["kind"], JobPhoto>> = {};
  for (const p of photos) out[p.kind] = p;
  return out;
}
