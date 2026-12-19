import { describe, expect, it } from "vitest";
import { isPlayerJobCategory, jobFieldFilter } from "./job.fields";

describe("isPlayerJobCategory", () => {
  it("is true for the four player categories only", () => {
    expect(["Professional Player", "Semi-Professional Player", "Amateur Player", "High School Player", "College/University Player"].every(isPlayerJobCategory)).toBe(true);
    expect(["On field staff", "Office Staff", "", undefined, ["Amateur Player"]].some(isPlayerJobCategory)).toBe(false);
  });
});

describe("jobFieldFilter", () => {
  it("players covers the five player categories", () => {
    expect(jobFieldFilter("players")?.jobCategory.$in).toHaveLength(5);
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
