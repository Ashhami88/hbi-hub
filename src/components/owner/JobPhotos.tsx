import type { JobPhoto } from "@/lib/owner-data";

/** Before and after thumbnails. Links expire after an hour. */
export function JobPhotos({ photos }: { photos: JobPhoto[] }) {
  if (photos.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {photos.map((p, i) => (
        <figure key={i} className="flex flex-col gap-1">
          {p.url ? (
            // Signed links to private storage; next/image would need the storage host whitelisted.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.url}
              alt={`${p.kind} photo`}
              className="h-28 w-full rounded-xl border border-border object-cover"
            />
          ) : (
            <div className="flex h-28 items-center justify-center rounded-xl border border-border bg-surface-2 text-xs text-text-2">
              Photo not available
            </div>
          )}
          <figcaption className="text-xs font-semibold capitalize text-text-2">
            {p.kind}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
