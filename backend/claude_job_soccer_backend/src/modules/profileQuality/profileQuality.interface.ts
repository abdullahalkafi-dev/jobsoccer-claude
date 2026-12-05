/**
 * Profile Quality Score: how complete, verified and up to date a profile is.
 * It is NOT a measure of professional ability (that is the interview assessment)
 * and recruitment results never add points (client's "keep three indicators separate").
 */

export type TProfileLevel = "incomplete" | "developing" | "complete" | "advanced" | "premium";

/** One thing that earns points, with what is still missing. */
export type TQualityItem = {
  key: string;
  label: string;
  earned: number;
  max: number;
  done: boolean;
  /** What to do to earn the rest of the points (shown to the candidate). English; see tipKey for other languages. */
  tip?: string;
  /** Key of the label in the en/es/fr catalog. */
  labelKey?: string;
  /** Key (+ params) of the tip in the en/es/fr catalog, so the tip can be shown in the viewer's language. */
  tipKey?: string;
  tipParams?: { fields?: string[]; more?: boolean };
  /** True when the tip only says the item is waiting for an admin review (sorted last). */
  waiting?: boolean;
};

export type TQualityCategory = {
  key: "completion" | "verification" | "media" | "maintenance";
  label: string;
  earned: number;
  max: number;
  items: TQualityItem[];
};

export type TProfileQuality = {
  /** 0-100. */
  score: number;
  level: TProfileLevel;
  /** 1-5 stars shown on cards (see {@link LEVEL_BANDS}). */
  stars: 1 | 2 | 3 | 4 | 5;
  categories: TQualityCategory[];
  /** Short improvement actions, best first (rule based, then AI written). */
  tips: string[];
  /**
   * AI judgement of the written parts (the CV). Kept with the
   * hash of what it judged, so the AI is only called again when that text changes.
   */
  ai?: TAiJudgement;
  /** Version of the point rules this score was calculated with (older scores are recalculated once). */
  rulesVersion?: number;
  calculatedAt: Date;
};

export type TAiJudgement = {
  hash: string;
  /** 0-1: how well the CV fits the candidate's role. */
  cvRelevance: number;
  /** Up to 2 personal, role-specific improvement actions (English, canonical). */
  tips: string[];
  /** Cached translations of `tips`, filled the first time a viewer reads in that language. */
  translations?: { es?: string[]; fr?: string[] };
  judgedAt: Date;
};

/** Score bands from the client's PDF; each band is one star level. */
export const LEVEL_BANDS: { level: TProfileLevel; stars: 1 | 2 | 3 | 4 | 5; min: number; label: string }[] = [
  { level: "premium", stars: 5, min: 90, label: "Premium Qualified" },
  { level: "advanced", stars: 4, min: 80, label: "Advanced" },
  { level: "complete", stars: 3, min: 60, label: "Complete" },
  { level: "developing", stars: 2, min: 40, label: "Developing" },
  { level: "incomplete", stars: 1, min: 0, label: "Incomplete" },
];

/**
 * Bump when the point rules change: every saved score is then recalculated once.
 * 2 = 2026-11-16: CV moved to Profile Completion, verification 13+12, interview 25 + methodology 5, new maintenance split.
 * 3 = 2026-11-22: methodology 10 and the staff photo is a basic detail; highlights need 2 for full points; club items only for
 *     professional players; national team games optional; gradual Maintenance (see doc/daily-workflow/maintenance-gradual-rules.md).
 * 5 = 2026-12-01 (client round 5): school players are not asked for availability; no SAT/ACT; GPA only for College; School name only for High School.
 * 6 = client round 6: school players are scored on Level (not League); SAT/ACT counts for High School; experience is scored by the
 *     number of entries (it has no description any more).
 * 7 = client round 6 answers: High School players have no Category.
 */
export const QUALITY_RULES_VERSION = 7;

/** Candidates at or above this score may apply to premium jobs (client: 90). */
export const PREMIUM_MIN_SCORE = 90;
