import { z } from "zod";
import { COLLEGE_LEVELS } from "../../../shared/constant/level.constant";

const createCollegeUniversityEmployerProfileDto = z.object({
    collegeOrUniversityName: z.string().trim().min(1, "College or university name is required"),
    country: z.string().min(1, "Country is required"),
    address: z.string().trim().min(1, "Address is required"),
    founded: z.string().trim().min(1, "Founded is required"),
    phoneNumber: z.string().trim().min(1, "Phone number is required").optional(),
    location: z.string().trim().min(1, "Location is required"),
    level: z.enum(COLLEGE_LEVELS, { error: "Level is required" }),
    socialMedia: z.string().trim().min(1, "Social media is required").optional(),
    website: z.string().trim().min(1, "Website is required"),
    clubContact: z.string().trim().min(1, "Club contact is required"),
    clubDescription: z.string().trim().min(1, "Club description is required"),
});

const updateCollegeUniversityEmployerProfileDto = createCollegeUniversityEmployerProfileDto.partial();

export type TCreateCollegeUniversityEmployerProfileDto = z.infer<
    typeof createCollegeUniversityEmployerProfileDto
>;
export type TUpdateCollegeUniversityEmployerProfileDto = z.infer<
    typeof updateCollegeUniversityEmployerProfileDto
>;

export const CollegeUniversityEmployerProfileDto = {
    createCollegeUniversityEmployerProfileDto,
    updateCollegeUniversityEmployerProfileDto,
};
