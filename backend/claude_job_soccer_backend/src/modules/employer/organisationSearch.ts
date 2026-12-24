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

export type TOrganisation = { name: string; contact: string };

/** Organisation name and contact ("name - position") of these employer accounts, by account id. */
export const organisationsOf = async (userIds: unknown[]): Promise<Map<string, TOrganisation>> => {
  const result = new Map<string, TOrganisation>();
  if (userIds.length === 0) return result;
  const users = await User.find({ _id: { $in: userIds }, userType: "employer" }).select("profileId").lean();
  const profileIds = [...new Set(users.filter((user) => user.profileId).map((user) => String(user.profileId)))];
  if (profileIds.length === 0) return result;

  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const byProfile = new Map<string, TOrganisation>();
  await Promise.all(
    ORGANISATIONS.map(async ({ model, nameField }) => {
      const profiles = await model.find({ _id: { $in: profileIds } }).select([nameField, "clubContact"]).lean();
      for (const profile of profiles) {
        byProfile.set(String(profile._id), { name: text(profile[nameField]), contact: text(profile.clubContact) });
      }
    })
  );
  for (const user of users) {
    const organisation = byProfile.get(String(user.profileId));
    if (organisation) result.set(String(user._id), organisation);
  }
  return result;
};

/**
 * Jobs carry the account that posted them. Cards and the job page show the name of the club, school,
 * university, company or agency instead of the contact person's name.
 */
export const addOrganisationNames = async <T>(jobs: T[]): Promise<T[]> => {
  const creators = jobs
    .map((job: any) => job?.creator?.creatorId)
    .filter((creator: any) => creator && typeof creator === "object" && creator._id);
  if (creators.length === 0) return jobs;

  const organisations = await organisationsOf(creators.map((creator: any) => creator._id));
  for (const creator of creators as any[]) {
    const name = organisations.get(String(creator._id))?.name;
    if (name) creator.organisationName = name;
  }
  return jobs;
};
