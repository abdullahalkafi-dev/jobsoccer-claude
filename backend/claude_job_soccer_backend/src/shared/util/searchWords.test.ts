import { describe, expect, it } from "vitest";
import { jobWordCondition, personNameCondition, rankJobMatches, searchWords, singular } from "./searchWords";

type Doc = Record<string, unknown>;

/** Enough of Mongo's $and / $or / $in / regex to run these conditions on plain objects. */
const matches = (doc: Doc, condition: any): boolean => {
  if (condition.$and) return condition.$and.every((c: any) => matches(doc, c));
  if (condition.$or) return condition.$or.some((c: any) => matches(doc, c));
  return Object.entries(condition).every(([path, test]: [string, any]) => {
    const value = path.split(".").reduce<any>((v, key) => v?.[key], doc);
    if (test instanceof RegExp) return test.test(String(value ?? ""));
    return test.$in.includes(value);
  });
};

const jobMatches = (job: Doc, term: string, clubs: Record<string, string[]> = {}) =>
  matches(job, { $and: searchWords(term).map((w) => jobWordCondition(w, clubs[w.toLowerCase()] ?? [])) });

describe("searchWords", () => {
  it("splits on spaces and ignores empty or non-text input", () => {
    expect(searchWords("  Marcus   Bennett ")).toEqual(["Marcus", "Bennett"]);
    expect(searchWords("   ")).toEqual([]);
    expect(searchWords(undefined)).toEqual([]);
    expect(searchWords(["a"])).toEqual([]);
    expect(searchWords("a b c d e f g h")).toHaveLength(6);
  });
});

describe("personNameCondition", () => {
  const marcus = { firstName: "Marcus", lastName: "Bennett" };

  it("finds a full name in either order, and part of a name", () => {
    for (const term of ["Marcus Bennett", "bennett marcus", "marc"]) {
      expect(matches(marcus, personNameCondition(searchWords(term)))).toBe(true);
    }
  });

  it("needs every word", () => {
    expect(matches(marcus, personNameCondition(searchWords("Marcus Alvarez")))).toBe(false);
  });

  it("ignores accents", () => {
    expect(matches({ firstName: "José", lastName: "Muñoz" }, personNameCondition(searchWords("jose munoz")))).toBe(true);
  });
});

describe("singular", () => {
  it("trims plural endings only", () => {
    expect(["coaches", "players", "analysts", "scouts", "boss", "gk"].map(singular)).toEqual([
      "coach",
      "player",
      "analyst",
      "scout",
      "boss",
      "gk",
    ]);
  });
});

describe("job search", () => {
  const job = {
    jobTitle: "Goalkeeper Coach for U18",
    position: "Goalkeeper Coach",
    jobCategory: "On Field Staff",
    location: "London",
    country: "United Kingdom",
    jobOverview: "Work with our academy in Germany.",
    creator: { creatorId: "club1" },
  };
  const clubs = { riverside: ["club1"], united: ["club1"], fc: ["club1", "club2"] };

  it("finds a job by title words, plural, and place", () => {
    expect(jobMatches(job, "goalkeeper coach")).toBe(true);
    expect(jobMatches(job, "coaches london")).toBe(true);
    expect(jobMatches(job, "keeper")).toBe(true);
  });

  it("finds a club's jobs by the club name", () => {
    expect(jobMatches(job, "Riverside United FC", clubs)).toBe(true);
    expect(jobMatches(job, "riverside coach", clubs)).toBe(true);
  });

  it("does not pull in another club's job just because one word is a country", () => {
    const other = { ...job, creator: { creatorId: "club9" } };
    expect(jobMatches(other, "Riverside United", clubs)).toBe(false);
  });

  it("matches long text only where a word begins", () => {
    expect(jobMatches(job, "many")).toBe(false);
    expect(jobMatches(job, "germany")).toBe(true);
  });

  it("lists title and club matches first, keeping newest first otherwise", () => {
    const mention = { jobTitle: "Team Manager", position: "Team Manager", creator: { creatorId: "x" }, id: 1 };
    const titled = { jobTitle: "Head Coach", position: "Head Coach", creator: { creatorId: "x" }, id: 2 };
    const titledOlder = { ...titled, id: 3 };
    expect(rankJobMatches([mention, titled, titledOlder], ["coach"], [[]]).map((j) => j.id)).toEqual([2, 3, 1]);
    expect(rankJobMatches([titled, mention], ["riverside"], [["x"]]).map((j) => j.id)).toEqual([2, 1]);
  });
});
