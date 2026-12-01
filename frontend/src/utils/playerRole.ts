/** The four player roles. Players have simpler forms than staff (no descriptions, a Diploma instead of a Degree, no contracts). */
const PLAYER_ROLES = ["Professional Player", "Amateur Player", "High School Player", "College/University Player"];

export const isPlayerRole = (role?: string | null): boolean => !!role && PLAYER_ROLES.includes(role);

/** The client does not want a Grade on the education of school and college players (they give their GPA at registration). */
export const isSchoolPlayerRole = (role?: string | null): boolean => role === "High School Player" || role === "College/University Player";

/** Only professional players have contracts, so only they get "Contract" as an employment type (client, round 5). */
export const allowsContractEmployment = (role?: string | null): boolean => role === "Professional Player";

export const showsEducationGrade = (role?: string | null): boolean => role !== "High School Player" && role !== "College/University Player";
