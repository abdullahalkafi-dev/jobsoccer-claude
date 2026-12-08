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
