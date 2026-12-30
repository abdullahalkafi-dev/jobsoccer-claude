import { model, Schema } from "mongoose";
import { TProfileVideo } from "../../video/video.constant";
import { profileVideoSchema } from "../../video/video.schema";
import { countryList } from "../../../shared/constant/country.constant";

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

export type THighSchoolPlayerProfile = {
  dateOfBirth: Date;
  placeOfBirth: string;
  nationality: string;
  phoneNumber?: string;
  /** Spoken languages, free text ("English, Spanish"). */
  languages?: string;
  gender: string;
  height: { size: number; unit: string };
  currentClub: string;
  position: PlayerPosition; 
  agent?: string;
  satOrAct?: string;
  weight: { size: number; unit: string };
  socialMedia?: string;
  highlightsLink?: string;
  foot: TFoot;
  level?: string;
  schoolName: string;
  country: (typeof countryList)[number];
  videos: TProfileVideo[];
};

const highSchoolPlayerProfileSchema = new Schema<THighSchoolPlayerProfile>(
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
    currentClub: { type: String, required: true, trim: true },
    position: {
      type: String,
      enum: Object.values(PlayerPosition),
      required: true,
    },
    agent: { type: String, required: false, trim: true },
    satOrAct: { type: String, required: false, trim: true },
    weight: {
      size: { type: Number, required: true },
      unit: { type: String, required: true, enum: ["kg", "lb"] },
    },
    socialMedia: { type: String, required: false, trim: true },
    highlightsLink: { type: String, required: false, trim: true },
    foot: {
      type: String,
      enum: Object.values(TFoot),
      required: true,
    },
    // asked at sign-up (see the DTO); optional here so older profiles can still be saved
    level: { type: String, required: false, trim: true },
    schoolName: { type: String, required: true, trim: true },
    country: {
      type: String,
      enum: countryList,
      required: true,
    },
    videos: { type: [profileVideoSchema], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const HighSchoolPlayerProfile = model<THighSchoolPlayerProfile>(
  "HighSchoolPlayerProfile",
  highSchoolPlayerProfileSchema,
  "highschoolcans" // keeps the existing collection after the model rename
);
