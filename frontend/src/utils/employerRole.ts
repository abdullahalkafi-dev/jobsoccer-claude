import { clubLevelOptions, collegeLevelOptions, highSchoolLevelOptions } from "@/constants/selectOptions";

/**
 * The profile fields each employer role has. Sign-up, the Edit window, the cards and the profile pages
 * all follow this list, so a field removed for a role disappears everywhere.
 */
export type TEmployerField =
  | "clubName"
  | "highSchoolName"
  | "collegeOrUniversityName"
  | "companyName"
  | "fifaLicenseNumber"
  | "country"
  | "address"
  | "location"
  | "founded"
  | "level"
  | "website"
  | "socialMedia"
  | "nationality"
  | "phoneNumber"
  | "clubContact"
  | "clubDescription";

const CONTACT: TEmployerField[] = ["country", "website", "socialMedia", "phoneNumber"];
const ORGANISATION: TEmployerField[] = [...CONTACT, "address", "founded", "clubContact", "clubDescription"];

const EMPLOYER_FIELDS: Record<string, readonly TEmployerField[]> = {
  "Professional Club": ["clubName", "level", ...ORGANISATION],
  Academy: ["clubName", "location", "level", ...ORGANISATION],
  "Amateur Club": ["clubName", "location", "level", ...ORGANISATION],
  "High School": ["highSchoolName", "location", "level", ...ORGANISATION],
  "College/University": ["collegeOrUniversityName", "location", "level", ...ORGANISATION],
  "Consulting Company": ["clubName", "location", ...ORGANISATION],
  Agent: ["companyName", "fifaLicenseNumber", "nationality", ...CONTACT],
};

export const employerHasField = (role: string | null | undefined, field: TEmployerField): boolean =>
  !!role && !!EMPLOYER_FIELDS[role]?.includes(field);

/** The field that holds the name of the club, school or company. */
export const employerNameField = (role?: string | null): "clubName" | "highSchoolName" | "collegeOrUniversityName" | "companyName" => {
  if (role === "High School") return "highSchoolName";
  if (role === "College/University") return "collegeOrUniversityName";
  if (role === "Agent") return "companyName";
  return "clubName";
};

/** A consulting company is not a club: its screens say "Company", like its sign-up form. The saved fields keep their names. */
export const usesCompanyWording = (role?: string | null): boolean => role === "Consulting Company";

/** The text key of the label above the name. */
export const employerNameLabel = (role?: string | null) => (usesCompanyWording(role) ? "companyName" : employerNameField(role));

export const employerName = (role: string | null | undefined, profile: object | null | undefined): string =>
  ((profile as Record<string, unknown> | null | undefined)?.[employerNameField(role)] as string) || "";

/** Amateur clubs and academies write their level (for example their league); the other roles choose from a list. */
export const employerLevelIsText = (role?: string | null): boolean => role === "Amateur Club" || role === "Academy";

export const employerLevelOptions = (role?: string | null): readonly string[] => {
  if (!employerHasField(role, "level") || employerLevelIsText(role)) return [];
  if (role === "High School") return highSchoolLevelOptions;
  if (role === "College/University") return collegeLevelOptions;
  return clubLevelOptions;
};

/**
 * The big name on an employer's page: the club, school, university, company or agency, not the contact
 * person. The person's name only when that name is empty.
 */
export const employerDisplayName = (
  employer: { role?: string | null; profile?: object | null; firstName?: string; lastName?: string } | null | undefined
): string =>
  employerName(employer?.role, employer?.profile).trim() ||
  `${employer?.firstName || ""} ${employer?.lastName || ""}`.trim();

export const nameInitials = (name: string): string => {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase();
};
