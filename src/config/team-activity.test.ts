import { expect, test } from "vitest";
import { teamActionLine } from "./team-activity";

test("team actions read in plain words, unknown ones are skipped", () => {
  expect(teamActionLine("job.pro_paid", "Taylor Team (test)")).toBe(
    "Taylor paid the pro",
  );
  expect(teamActionLine("update.sent", "Lee Leasing (test)")).toBe(
    "Lee sent an update to residents",
  );
  expect(teamActionLine("job.photo_added", "Pat Pro")).toBeNull();
  expect(teamActionLine("resident.invited", "Lee Leasing (test)")).toBeNull();
});
