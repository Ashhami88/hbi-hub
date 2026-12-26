import { expect, test } from "vitest";
import { parseServiceAreas, serviceAreaMatch } from "./serviceArea";

test("service area match: within, outside, not configured", () => {
  expect(serviceAreaMatch("Parkville, Towson", "Parkville").status).toBe("within");
  expect(serviceAreaMatch("Baltimore City", "Baltimore City, MD").status).toBe("within");
  expect(serviceAreaMatch("Towson", "Canton").status).toBe("outside");
  expect(serviceAreaMatch("", "Canton").status).toBe("not_configured");
  expect(serviceAreaMatch(null, "Canton").status).toBe("not_configured");
  expect(serviceAreaMatch("Towson", "").status).toBe("unknown");
});

test("does not match on part of a word", () => {
  expect(serviceAreaMatch("Park", "Parkville").status).toBe("outside");
});

test("areas can be split by commas, semicolons or new lines", () => {
  expect(parseServiceAreas("Towson; Canton\nFells Point, ")).toEqual([
    "towson",
    "canton",
    "fells point",
  ]);
});
