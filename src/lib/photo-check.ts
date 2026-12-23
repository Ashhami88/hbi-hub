/**
 * Photo uploads: the browser's label for a file can be faked, so we also look
 * at the file's first bytes and accept only real JPG, PNG, WebP or HEIC pictures.
 * (Phase 8 security review.)
 */
const types: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

const ascii = (b: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...b.slice(from, to));

/** What the first bytes say the file really is, or null if it isn't one of our picture types. */
export function sniffPhoto(
  b: Uint8Array,
): "jpeg" | "png" | "webp" | "heic" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return "jpeg";
  if (b.length >= 8 && ascii(b, 0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP")
    return "webp";
  if (b.length >= 12 && ascii(b, 4, 8) === "ftyp") {
    const brand = ascii(b, 8, 12);
    if (
      ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"].includes(
        brand,
      )
    )
      return "heic";
  }
  return null;
}

/** The file ending to store it under, or null if the label or the bytes aren't a picture we take. */
export async function photoExt(photo: File): Promise<string | null> {
  const ext = types[photo.type];
  if (!ext) return null;
  const real = sniffPhoto(
    new Uint8Array(await photo.slice(0, 16).arrayBuffer()),
  );
  if (!real) return null;
  const labelled =
    ext === "jpg"
      ? "jpeg"
      : ext === "png"
        ? "png"
        : ext === "webp"
          ? "webp"
          : "heic";
  return real === labelled ? ext : null;
}
