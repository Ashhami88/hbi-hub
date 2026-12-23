import { describe, expect, test } from "vitest";
import { toPins, type MapProperty } from "./map";

const prop = (ids: string[]): MapProperty => ({
  property_id: "p1",
  name: "Sample Property A1",
  area: "Sample area",
  lat: 39.3,
  lng: -76.6,
  open_job_ids: ids,
});
const now = new Date("2026-12-17T12:00:00Z");
const hoursAgo = (h: number) =>
  new Date(now.getTime() - h * 3_600_000).toISOString();

describe("Today map pins", () => {
  test("no open jobs is green", () => {
    expect(toPins([prop([])], [], now)[0]).toMatchObject({
      tone: "ok",
      chip: "On track",
      line: "No open jobs",
    });
  });
  test("a pro on site is blue", () => {
    const pin = toPins(
      [prop(["a"])],
      [
        {
          id: "a",
          title: "Leak repair",
          status: "checked_in",
          tier: "standard",
          paid_at: hoursAgo(1),
        },
      ],
      now,
    )[0];
    expect(pin).toMatchObject({
      tone: "active",
      chip: "Pro on site",
      line: "Leak repair",
    });
  });
  test("a late job is amber, even next to an active one", () => {
    const pin = toPins(
      [prop(["a", "b"])],
      [
        {
          id: "a",
          title: "Leak repair",
          status: "checked_in",
          tier: "standard",
          paid_at: hoursAgo(1),
        },
        {
          id: "b",
          title: "Lock repair",
          status: "open",
          tier: "urgent",
          paid_at: hoursAgo(20),
        },
      ],
      now,
    )[0];
    expect(pin).toMatchObject({
      tone: "late",
      chip: "Late",
      line: "1 late job",
    });
  });
  test("a dispute is amber", () => {
    const pin = toPins(
      [prop(["a"])],
      [
        {
          id: "a",
          title: "Leak repair",
          status: "disputed",
          tier: "standard",
          paid_at: hoursAgo(1),
        },
      ],
      now,
    )[0];
    expect(pin).toMatchObject({
      tone: "late",
      chip: "On hold",
      line: "1 job on hold",
    });
  });
  test("waiting jobs stay green", () => {
    const pin = toPins(
      [prop(["a"])],
      [
        {
          id: "a",
          title: "Leak repair",
          status: "open",
          tier: "standard",
          paid_at: hoursAgo(2),
        },
      ],
      now,
    )[0];
    expect(pin).toMatchObject({ tone: "ok", line: "1 open job, none late" });
  });
});
