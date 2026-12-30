import { z } from "zod";
import { highlightsLinkField } from "../../../shared/util/highlightsLink";
import { HIGH_SCHOOL_LEVELS } from "../../../shared/constant/level.constant";

const createHighSchoolPlayerProfileDto = z.object({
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
    gender: z.string().trim().min(1, "Gender is required"),
    height: z.object({
        size: z.number().positive("Height must be positive"),
        unit: z.enum(["cm", "m", "in", "ft"]),
    }),
    currentClub: z.string().trim().min(1, "Current club is required"),
    position: z.enum([
        "GK",
        "Central back",
        "Left back",
        "Right back",
        "Defensive midfielder",
        "Central midfielder",
        "Attacking midfielder",
        "Right winger",
        "Left winger",
        "Striker",
    ]),
    agent: z.string().trim().min(1, "Agent is required").optional(),
    satOrAct: z.string().trim().min(1, "SAT or ACT is required").optional(),
    weight: z.object({
        size: z.number().positive("Weight must be positive"),
        unit: z.enum(["kg", "lb"]),
    }),
    socialMedia: z.string().trim().min(1, "Social media is required").optional(),
    highlightsLink: highlightsLinkField,
    foot: z.enum(["Right", "Left", "Both"]),
    level: z.enum(HIGH_SCHOOL_LEVELS, { error: "Level is required" }),
    schoolName: z.string().trim().min(1, "School name is required"),
    country: z.string().min(1, "Country is required"),
});

const updateHighSchoolPlayerProfileDto = createHighSchoolPlayerProfileDto.partial();

export type TCreateHighSchoolPlayerProfileDto = z.infer<typeof createHighSchoolPlayerProfileDto>;
export type TUpdateHighSchoolPlayerProfileDto = z.infer<typeof updateHighSchoolPlayerProfileDto>;

export const HighSchoolPlayerProfileDto = {
    createHighSchoolPlayerProfileDto,
    updateHighSchoolPlayerProfileDto,
};
