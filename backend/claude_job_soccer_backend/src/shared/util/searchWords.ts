import { accentInsensitivePattern, accentInsensitiveRegex } from "./searchRegex";

/**
 * One search box, three kinds of result. All of them follow the same rule: every word the visitor
 * types must be found, in any order ("Bennett Marcus" finds Marcus Bennett).
 */
const MAX_WORDS = 6;

export const searchWords = (term: unknown): string[] =>
  typeof term === "string" ? term.trim().split(/\s+/).filter(Boolean).slice(0, MAX_WORDS) : [];

/** Person's name: each word is in the first or the last name. */
export const personNameCondition = (words: string[]) => ({
  $and: words.map((word) => ({
    $or: [{ firstName: accentInsensitiveRegex(word) }, { lastName: accentInsensitiveRegex(word) }],
  })),
});

/** "coaches" also finds "coach", "players" also finds "player". */
export const singular = (word: string): string => {
  if (word.length > 4 && /(ches|shes|sses|xes)$/i.test(word)) return word.slice(0, -2);
  if (word.length > 3 && /[^s]s$/i.test(word)) return word.slice(0, -1);
  return word;
};

/** Match only where a word begins, so "man" does not find "Germany" inside a long description. */
const startsWord = (word: string): RegExp => new RegExp(`(?<![a-zÀ-ɏ])${accentInsensitivePattern(word)}`, "i");

/**
 * One search word against a job. `clubUserIds` are the employers whose club / school / company
 * name contains this word, so a club's name finds its jobs.
 */
export const jobWordCondition = <Id>(word: string, clubUserIds: Id[]) => {
  const stem = singular(word);
  const anywhere = accentInsensitiveRegex(stem);
  const atStart = startsWord(stem);
  return {
    $or: [
      { jobTitle: anywhere },
      { position: anywhere },
      { jobCategory: atStart },
      { location: atStart },
      { country: atStart },
      { jobOverview: atStart },
      ...(clubUserIds.length ? [{ "creator.creatorId": { $in: clubUserIds } }] : []),
    ],
  };
};

type RankableJob = { jobTitle?: string; position?: string; creator?: { creatorId?: unknown } };

/**
 * Best matches first: a job counts one point for every word found in its title, position or club
 * name. Jobs with equal points keep the order they came in (newest first).
 */
export const rankJobMatches = <T extends RankableJob>(jobs: T[], words: string[], clubUserIdsByWord: unknown[][]): T[] => {
  const patterns = words.map((word) => accentInsensitiveRegex(singular(word)));
  const clubs = clubUserIdsByWord.map((ids) => new Set(ids.map(String)));
  const points = (job: T) =>
    patterns.filter(
      (pattern, i) =>
        pattern.test(job.jobTitle ?? "") ||
        pattern.test(job.position ?? "") ||
        !!clubs[i]?.has(String(job.creator?.creatorId))
    ).length;
  return jobs
    .map((job) => ({ job, score: points(job) }))
    .sort((a, b) => b.score - a.score)
    .map(({ job }) => job);
};
