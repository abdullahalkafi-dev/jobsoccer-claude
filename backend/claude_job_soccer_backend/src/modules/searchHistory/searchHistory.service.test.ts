import { beforeEach, describe, expect, it, vi } from "vitest";

// A tiny in-memory Redis: sorted sets and sets, only what the service uses
const zsets = new Map<string, Map<string, number>>();
const sets = new Map<string, Set<string>>();
vi.mock("../../shared/redis/redisClient", () => ({
  default: {
    ensureConnected: async () => {},
    del: async () => {},
    client: {
      zincrby: async (k: string, n: number, m: string) => {
        const z = zsets.get(k) ?? new Map();
        z.set(m, (z.get(m) ?? 0) + n);
        zsets.set(k, z);
      },
      zrevrange: async (k: string, a: number, b: number) =>
        [...(zsets.get(k) ?? new Map()).entries()].sort((x, y) => y[1] - x[1]).map(([m]) => m).slice(a, b + 1),
      sadd: async (k: string, m: string) => {
        const s = sets.get(k) ?? new Set();
        s.add(m);
        sets.set(k, s);
      },
      scard: async (k: string) => sets.get(k)?.size ?? 0,
      expire: async () => {},
    },
  },
}));

import { SearchHistoryService, SearchEntityType, looksPrivate } from "./searchHistory.service";

beforeEach(() => {
  zsets.clear();
  sets.clear();
});

describe("popular searches privacy rule", () => {
  it("flags e-mails, phone numbers, links and very long text", () => {
    expect(looksPrivate("ana@club.com")).toBe(true);
    expect(looksPrivate("+33 6 12 34 56 78")).toBe(true);
    expect(looksPrivate("https://x.com/ana")).toBe(true);
    expect(looksPrivate("a".repeat(41))).toBe(true);
    expect(looksPrivate("goalkeeper coach")).toBe(false);
    expect(looksPrivate("u19")).toBe(false);
  });

  it("shows a word only after 3 different people searched it", async () => {
    const t = SearchEntityType.CANDIDATE;
    for (let i = 0; i < 10; i++) await SearchHistoryService.recordSearch(t, "Maria Lopez", "user-1"); // one person, many times
    expect(await SearchHistoryService.getTopSearches(t)).toEqual([]);

    await SearchHistoryService.recordSearch(t, "striker", "user-1");
    await SearchHistoryService.recordSearch(t, "striker", "user-2");
    expect(await SearchHistoryService.getTopSearches(t)).toEqual([]);
    await SearchHistoryService.recordSearch(t, "striker", "user-3");
    expect(await SearchHistoryService.getTopSearches(t)).toEqual(["striker"]);
  });

  it("counts all visitors without an account as one person", async () => {
    const t = SearchEntityType.JOB;
    for (let i = 0; i < 5; i++) await SearchHistoryService.recordSearch(t, "coach");
    expect(await SearchHistoryService.getTopSearches(t)).toEqual([]);
  });

  it("never stores private-looking words", async () => {
    const t = SearchEntityType.EMPLOYER;
    for (const u of ["a", "b", "c", "d"]) await SearchHistoryService.recordSearch(t, "boss@club.com", u);
    expect(await SearchHistoryService.getTopSearches(t)).toEqual([]);
  });
});
