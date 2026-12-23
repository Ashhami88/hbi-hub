import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Only the job's tenant or HBI staff can receive this snapshot (database RPC). */
export type TenantTrip = {
  job_id: string;
  pro_first_name: string;
  job_title: string;
  on_my_way_at: string;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  recorded_at: string | null;
  home_lat: number | null;
  home_lng: number | null;
  eta_minutes: number | null;
  eta_checked_at: string | null;
};

export async function getTenantTrip(jobId: string): Promise<TenantTrip | null> {
  const db = await createClient();
  const { data, error } = await db.rpc("job_trip", { p_job: jobId });
  if (error) return null;
  const trip = ((data as TenantTrip[] | null) ?? [])[0];
  if (!trip) return null;

  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  const locationFresh =
    trip.recorded_at &&
    Date.now() - Date.parse(trip.recorded_at) <= 5 * 60_000;
  if (
    !key ||
    !locationFresh ||
    trip.lat == null ||
    trip.lng == null ||
    trip.home_lat == null ||
    trip.home_lng == null
  )
    return { ...trip, eta_minutes: null };

  // This database claim keeps concurrent page refreshes from generating
  // repeated paid route lookups for the same trip.
  const { data: claimed, error: claimError } = await db.rpc("claim_trip_eta", {
    p_job: jobId,
  });
  if (claimError || !claimed) return trip;

  const eta = await routeMinutes(trip, key);
  try {
    await createAdminClient()
      .from("pro_trip_spots")
      .update({ eta_minutes: eta })
      .eq("job_id", jobId);
  } catch {
    // Keep the current estimate for this response; a later refresh can retry.
  }
  return { ...trip, eta_minutes: eta, eta_checked_at: new Date().toISOString() };
}

async function routeMinutes(
  trip: TenantTrip,
  key: string,
): Promise<number | null> {
  try {
    const response = await fetch(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask": "routes.duration",
        },
        body: JSON.stringify({
          origin: {
            location: { latLng: { latitude: trip.lat, longitude: trip.lng } },
          },
          destination: {
            location: {
              latLng: {
                latitude: trip.home_lat,
                longitude: trip.home_lng,
              },
            },
          },
          travelMode: "DRIVE",
          routingPreference: "TRAFFIC_AWARE",
        }),
        signal: AbortSignal.timeout(4_000),
        cache: "no-store",
      },
    );
    if (!response.ok) return null;
    const result = (await response.json()) as {
      routes?: { duration?: string }[];
    };
    const seconds = Number(result.routes?.[0]?.duration?.replace(/s$/, ""));
    return Number.isFinite(seconds) && seconds > 0
      ? Math.min(1440, Math.max(1, Math.ceil(seconds / 60)))
      : null;
  } catch {
    return null;
  }
}
