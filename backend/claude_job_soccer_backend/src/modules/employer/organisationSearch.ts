import { accentInsensitiveRegex } from "../../shared/util/searchRegex";
import { User } from "../user/user.model";
import { AcademyEmployerProfile } from "./academyEmployerProfile/academyEmployerProfile.model";
import { AgentEmployerProfile } from "./agentEmployerProfile/agentEmployerProfile.model";
import { AmateurClubEmployerProfile } from "./amateurClubEmployerProfile/amateurClubEmployerProfile.model";
import { CollegeUniversityEmployerProfile } from "./collegeUniversityEmployerProfile/collegeUniversityEmployerProfile.model";
import { ConsultingCompanyEmployerProfile } from "./consultingCompanyEmployerProfile/consultingCompanyEmployerProfile.model";
import { HighSchoolEmployerProfile } from "./highSchoolEmployerProfile/highSchoolEmployerProfile.model";
import { ProfessionalClubEmployerProfile } from "./professionalClubEmployerProfile/professionalClubEmployerProfile.model";

/** Each kind of employer keeps the name of its club, school or company in its own field. */
const ORGANISATIONS: { model: any; nameField: string }[] = [
  { model: ProfessionalClubEmployerProfile, nameField: "clubName" },
  { model: AcademyEmployerProfile, nameField: "clubName" },
  { model: AmateurClubEmployerProfile, nameField: "clubName" },
  { model: ConsultingCompanyEmployerProfile, nameField: "clubName" },
  { model: HighSchoolEmployerProfile, nameField: "highSchoolName" },
  { model: CollegeUniversityEmployerProfile, nameField: "collegeOrUniversityName" },
  { model: AgentEmployerProfile, nameField: "companyName" },
];

export const EMPLOYER_PROFILE_MODELS = ORGANISATIONS.map(({ model }) => model);

/** Profile ids (as stored on the user) of organisations whose name has all the words. */
export const findOrganisationProfileIds = async (words: string[]): Promise<string[]> => {
  if (words.length === 0) return [];
  const lists = await Promise.all(
    ORGANISATIONS.map(({ model, nameField }) =>
      model.distinct("_id", { $and: words.map((word) => ({ [nameField]: accentInsensitiveRegex(word) })) })
    )
  );
  return lists.flat().map(String);
};

/** The employer accounts behind those organisations (a job points to the account). */
export const findOrganisationUserIds = async (words: string[]) => {
  const profileIds = await findOrganisationProfileIds(words);
  if (profileIds.length === 0) return [];
  return User.distinct("_id", {
    userType: "employer",
    isDeleted: { $ne: true },
    profileId: { $in: profileIds },
  });
};

/**
 * Jobs carry the account that posted them. Cards and the job page show the name of the club, school,
 * university or company instead of the contact person's name. Agents are people, so their jobs keep
 * the agent's own name.
 */
const NAMED_BY_ORGANISATION = ORGANISATIONS.filter(({ model }) => model !== AgentEmployerProfile);

export const addOrganisationNames = async <T>(jobs: T[]): Promise<T[]> => {
  const creators = jobs
    .map((job: any) => job?.creator?.creatorId)
    .filter((creator: any) => creator && typeof creator === "object" && creator._id);
  if (creators.length === 0) return jobs;

  const users = await User.find({ _id: { $in: creators.map((creator: any) => creator._id) } })
    .select("profileId")
    .lean();
  const profileIdByUser = new Map(users.filter((user: any) => user.profileId).map((user: any) => [String(user._id), String(user.profileId)]));
  const profileIds = [...new Set(profileIdByUser.values())];
  if (profileIds.length === 0) return jobs;

  const nameByProfile = new Map<string, string>();
  await Promise.all(
    NAMED_BY_ORGANISATION.map(async ({ model, nameField }) => {
      const profiles = await model.find({ _id: { $in: profileIds } }).select(nameField).lean();
      for (const profile of profiles) {
        const name = typeof profile[nameField] === "string" ? profile[nameField].trim() : "";
        if (name) nameByProfile.set(String(profile._id), name);
      }
    })
  );

  for (const creator of creators as any[]) {
    const name = nameByProfile.get(profileIdByUser.get(String(creator._id)) ?? "");
    if (name) creator.organisationName = name;
  }
  return jobs;
};
