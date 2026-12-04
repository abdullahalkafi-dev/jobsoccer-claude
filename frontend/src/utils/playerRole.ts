import {
  collegeLevelOptions,
  highSchoolLevelOptions,
  schoolPlayerCategoryOptions,
  staffCategoryOptions,
  staffLevelOptions,
} from "@/constants/selectOptions";

/** The four player roles. Players have simpler forms than staff (no descriptions, a Diploma instead of a Degree, no contracts). */
const PLAYER_ROLES = ["Professional Player", "Amateur Player", "High School Player", "College/University Player"];

export const isPlayerRole = (role?: string | null): boolean => !!role && PLAYER_ROLES.includes(role);

/**
 * Profile fields that only some candidate roles have. Sign-up, the Edit window and the profile pages
 * all follow this list. Fields that are not listed here are not restricted by role.
 */
const ROLE_FIELDS: Record<string, readonly string[]> = {
  availability: ["Professional Player", "Amateur Player", "On field staff", "Office Staff"],
  league: ["Amateur Player", "On field staff"],
  level: ["High School Player", "College/University Player", "On field staff"],
  category: ["High School Player", "On field staff"],
  schoolName: ["High School Player"],
  satOrAct: ["High School Player"],
  collegeOrUniversity: ["College/University Player"],
  diploma: ["College/University Player"],
  gpa: ["College/University Player"],
};

export const candidateHasField = (role: string | null | undefined, field: string): boolean =>
  !ROLE_FIELDS[field] || (!!role && ROLE_FIELDS[field].includes(role));

/** Level choices of the roles that have a "Level". */
export const candidateLevelOptions = (role?: string | null): readonly string[] => {
  if (role === "High School Player") return highSchoolLevelOptions;
  if (role === "College/University Player") return collegeLevelOptions;
  if (role === "On field staff") return staffLevelOptions;
  return [];
};

export const candidateCategoryOptions = (role?: string | null): readonly string[] => {
  if (role === "High School Player") return schoolPlayerCategoryOptions;
  if (role === "On field staff") return staffCategoryOptions;
  return [];
};

/** The client does not want a Grade on the education of school and college players (they give their GPA at registration). */
export const isSchoolPlayerRole = (role?: string | null): boolean => role === "High School Player" || role === "College/University Player";

/**
 * Employment types in the Experience windows (client, rounds 5 and 6):
 * professional players have contracts, the other players can say "No Contract", staff have neither.
 */
export const employmentTypesFor = (role?: string | null): readonly string[] => {
  if (role === "Professional Player") return ["FullTime", "PartTime", "Contract"];
  if (isPlayerRole(role)) return ["FullTime", "PartTime", "NoContract"];
  return ["FullTime", "PartTime"];
};

export const showsEducationGrade = (role?: string | null): boolean => role !== "High School Player" && role !== "College/University Player";
