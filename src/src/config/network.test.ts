import { expect, test } from "vitest";
import {
  checksLine,
  firstLookHours,
  hiredByLine,
  isNewToHbi,
  tradesOf,
} from "./network";

test("network labels", () => {
  expect(isNewToHbi({ jobs_done: 4 })).toBe(true);
  expect(isNewToHbi({ jobs_done: 5 })).toBe(false);
  expect(
    checksLine({
      license_checked: true,
      insured: false,
      background_checked: true,
    }),
  ).toBe("License checked · Background checked");
  expect(hiredByLine(1)).toBe("Hired by 1 landlord or manager");
  expect(hiredByLine(3)).toBe("Hired by 3 landlords and managers");
  expect(
    tradesOf([
      { trades: ["Plumbing", "Handyman"] },
      { trades: ["Electrical", "Handyman"] },
    ]),
  ).toEqual(["Electrical", "Handyman", "Plumbing"]);
  expect([firstLookHours("urgent"), firstLookHours("standard")]).toEqual([
    2, 12,
  ]);
});
