import { describe, expect, it } from "vitest";
import { jobFieldFilter } from "./job.fields";

describe("jobFieldFilter", () => {
  it("players covers the four player categories", () => {
    expect(jobFieldFilter("players")?.jobCategory.$in).toHaveLength(4);
  });

  it("staff cards filter by position", () => {
    expect(jobFieldFilter("analysts")).toEqual({ position: { $in: ["Video Analyst", "Data Analyst"] } });
  });

  it("ignores anything that is not a card", () => {
    expect(jobFieldFilter("toString")).toBeNull();
    expect(jobFieldFilter(["players"])).toBeNull();
    expect(jobFieldFilter(undefined)).toBeNull();
  });
});
