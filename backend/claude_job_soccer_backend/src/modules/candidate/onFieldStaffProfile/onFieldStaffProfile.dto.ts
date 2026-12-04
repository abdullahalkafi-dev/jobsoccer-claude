import { OnFieldStaffPosition } from "../../../shared/constant/position.constant";
import { z } from "zod";
import { STAFF_CATEGORIES, STAFF_LEVELS } from "../../../shared/constant/level.constant";

const createOnFieldStaffProfileDto = z.object({
    dateOfBirth: z
        .string()
        .refine(
            (date) => {
                const parsedDate = new Date(date);
                return !isNaN(parsedDate.getTime()) && parsedDate < new Date();
            },
            {
                message: "Date of birth must be a valid date in the past",
            }
        )
        .transform((date) => new Date(date)),
    placeOfBirth: z.string().trim().min(1, "Place of birth is required"),
    nationality: z.string().trim().min(1, "Nationality is required"),
    phoneNumber: z.string().trim().min(1, "Phone number is required").optional(),
  languages: z.string().trim().max(300, "Languages cannot exceed 300 characters").optional(),
    currentClub: z.string().trim().min(1, "Current club is required"),
    availability: z.string().trim().min(1, "Availability is required").optional(),
    country: z.string().min(1, "Country is required"),
    league: z.string().trim().min(1, "League is required"),
    level: z.enum(STAFF_LEVELS, { error: "Level is required" }),
    category: z.enum(STAFF_CATEGORIES).optional(),
    gender: z.enum(["Male", "Female","Other"]),
    socialMedia: z.string().trim().min(1, "Social media is required").optional(),
    agent: z.string().trim().min(1, "Agent is required").optional(),
    position: z.enum(OnFieldStaffPosition),
});

const updateOnFieldStaffProfileDto = createOnFieldStaffProfileDto.partial();

export type TCreateOnFieldStaffProfileDto = z.infer<typeof createOnFieldStaffProfileDto>;
export type TUpdateOnFieldStaffProfileDto = z.infer<typeof updateOnFieldStaffProfileDto>;

export const OnFieldStaffProfileDto = {
    createOnFieldStaffProfileDto,
    updateOnFieldStaffProfileDto,
};