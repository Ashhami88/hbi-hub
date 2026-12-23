import { describe, expect, test } from "vitest";
import { photoExt, sniffPhoto } from "./photo-check";

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(
    parts.flatMap((p) =>
      typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p,
    ),
  );

describe("photo check", () => {
  test("knows real pictures by their first bytes", () => {
    expect(sniffPhoto(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(sniffPhoto(bytes("\x89PNG\r\n\x1a\n"))).toBe("png");
    expect(sniffPhoto(bytes("RIFF", [0, 0, 0, 0], "WEBP"))).toBe("webp");
    expect(sniffPhoto(bytes([0, 0, 0, 24], "ftypheic"))).toBe("heic");
    expect(sniffPhoto(bytes("<html><script>"))).toBeNull();
    expect(sniffPhoto(bytes("%PDF-1.7"))).toBeNull();
  });
  test("refuses a file whose label doesn't match what it is", async () => {
    const jpg = bytes([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
    expect(
      await photoExt(new File([jpg], "a.jpg", { type: "image/jpeg" })),
    ).toBe("jpg");
    expect(
      await photoExt(new File([jpg], "a.png", { type: "image/png" })),
    ).toBeNull();
    expect(
      await photoExt(
        new File([bytes("<svg onload=x>")], "a.jpg", { type: "image/jpeg" }),
      ),
    ).toBeNull();
    expect(
      await photoExt(new File([jpg], "a.gif", { type: "image/gif" })),
    ).toBeNull();
  });
});
