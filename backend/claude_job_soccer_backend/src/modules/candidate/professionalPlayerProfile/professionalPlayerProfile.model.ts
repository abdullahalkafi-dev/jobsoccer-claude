import { model, Schema } from "mongoose";
import { TProfileVideo } from "../../video/video.constant";
import { profileVideoSchema } from "../../video/video.schema";
import { countryList } from "../../../shared/constant/country.constant";

enum TNationalTeamCategory {
  U14 = "U14",
  U15 = "U15",
  U16 = "U16",
  U17 = "U17",
  U18 = "U18",
  U19 = "U19",
  U20 = "U20",
  U21 = "U21",
  CURRENT_INTERNATIONAL = "Current International",
}
enum PlayerPosition {
  GK = "GK",
  CENTRAL_BACK = "Central back",
  LEFT_BACK = "Left back",
  RIGHT_BACK = "Right back",
  DEFENSIVE_MIDFIELDER = "Defensive midfielder",
  CENTRAL_MIDFIELDER = "Central midfielder",
  ATTACKING_MIDFIELDER = "Attacking midfielder",
  // Old name, no longer offered. Kept so profiles saved before 2026-12 still validate until their data is moved.
  OFFENSIVE_MIDFIELDER = "Offensive midfielder",
  RIGHT_WINGER = "Right winger",
  LEFT_WINGER = "Left winger",
  /** Legacy value (removed from the choices 2026-11-22; old profiles are migrated to Striker). */
  FORWARD = "Forward",
  STRIKER = "Striker",
}

enum TFoot {
  RIGHT = "Right",
  LEFT = "Left",
  BOTH = "Both",
}

export type TProfessionalPlayerProfile = {
  dateOfBirth: Date;
  placeOfBirth: string;
  nationality: string;
  phoneNumber?: string;
  /** Spoken languages, free text ("English, Spanish"). */
  languages?: string;
  gender: string;
  height: { size: number; unit: string };
  nationalTeamCategory?: TNationalTeamCategory[];
  currentClub: string;
  division: string;
  position: PlayerPosition;
  agent?: string;
  country: (typeof countryList)[number];
  availability: string;
  weight: { size: number; unit: string };
  nationalTeamGames?: string;
  socialMedia?: string;
  highlightsLink?: string;
  foot: TFoot;
  teamsJoined: string;
  contractExpires: string;
  videos: TProfileVideo[];
};

export const professionalPlayerProfileSchema = new Schema<TProfessionalPlayerProfile>(
    {
        dateOfBirth: { type: Date, required: true },
        placeOfBirth: { type: String, required: true, trim: true },
        nationality: { type: String, required: true, trim: true },
        phoneNumber: { type: String, required: false, trim: true },
    languages: { type: String, required: false, trim: true },
        gender: { type: String, required: true, trim: true },
        height: {
            size: { type: Number, required: true },
            unit: { type: String, required: true, enum: ["cm", "m", "in", "ft"] },
        },
        // A list: the player may have been in the national team in several categories (old documents hold one string).
        nationalTeamCategory: {
            type: [{ type: String, enum: Object.values(TNationalTeamCategory) }],
            default: undefined,
            required: false,
        },
        currentClub: { type: String, required: true, trim: true },
        division: { type: String, required: true, trim: true },
        position: {
            type: String,
            enum: Object.values(PlayerPosition),
            required: true,
        },
        agent: { type: String, required: false, trim: true },
        country: {
            type: String,
            enum: countryList,
            required: true,
        },
        availability: {
            type: String,
            required: false,
        },
        weight: {
            size: { type: Number, required: true },
            unit: { type: String, required: true, enum: ["kg", "lb"] },
        },
        nationalTeamGames: { type: String, required: false, trim: true },
        socialMedia: { type: String, required: false, trim: true },
        highlightsLink: { type: String, required: false, trim: true },
        foot: {
            type: String,
            enum: Object.values(TFoot),
            required: true,
        },
        teamsJoined: { type: String, required: true, trim: true },
        contractExpires: { type: String, required: true, trim: true },
        videos: { type: [profileVideoSchema], default: [] },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

export const ProfessionalPlayerProfile = model<TProfessionalPlayerProfile>(
  "ProfessionalPlayerProfile",
  professionalPlayerProfileSchema,
  "professionalplayercans" // keeps the existing collection after the model rename
);
