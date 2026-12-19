import { CandidateRole } from "../user/user.interface";

/**
 * The six "Find Opportunities in Your Field" cards on the Candidates page.
 * Each card is a group of job categories (players) or positions (staff).
 * Position names are the same ones an employer picks when posting a job.
 */
const JOB_FIELDS: Record<string, { jobCategory?: string[]; position?: string[] }> = {
  players: {
    jobCategory: [
      CandidateRole.PROFESSIONAL_PLAYER,
      CandidateRole.SEMI_PROFESSIONAL_PLAYER,
      CandidateRole.AMATEUR_PLAYER,
      CandidateRole.HIGH_SCHOOL,
      CandidateRole.COLLEGE_UNIVERSITY,
    ],
  },
  coaches: {
    position: [
      "Head Coach",
      "Assistant Coach",
      "Goalkeeper Coach",
      "Mental Coach",
      "Attacking Coach",
      "Defensive Coach",
      "Technical Development Coach",
      "Technical Director",
      "Academy Director",
      "Director of Coaching",
    ],
  },
  analysts: { position: ["Video Analyst", "Data Analyst"] },
  "fitness-nutrition": { position: ["Nutritionist"] },
  scouting: { position: ["Scout"] },
  administration: {
    position: [
      "Administrative Director",
      "Community Manager",
      "Digital Marketing",
      "Event Manager",
      "PR & Communications Manager",
      "Team Manager",
    ],
  },
};

/** Player jobs show their category (Professional, Amateur, High School, College/University) and have no contract type. */
export const PLAYER_JOB_CATEGORIES: readonly string[] = JOB_FIELDS.players.jobCategory!;

export const isPlayerJobCategory = (category: unknown): boolean =>
  typeof category === "string" && PLAYER_JOB_CATEGORIES.includes(category);

/** Mongo conditions for a field card; null when the value is not one of the six. */
export const jobFieldFilter = (field: unknown): Record<string, { $in: string[] }> | null => {
  if (typeof field !== "string" || !Object.prototype.hasOwnProperty.call(JOB_FIELDS, field)) return null;
  const { jobCategory, position } = JOB_FIELDS[field];
  return {
    ...(jobCategory ? { jobCategory: { $in: jobCategory } } : {}),
    ...(position ? { position: { $in: position } } : {}),
  };
};
