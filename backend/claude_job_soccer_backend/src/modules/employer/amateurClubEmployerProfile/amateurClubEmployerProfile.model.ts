import { model, Schema } from "mongoose";
import { countryList } from "../../../shared/constant/country.constant";

export type TAmateurClubEmployerProfile = {
  clubName: string;
  country: (typeof countryList)[number];
  address: string;
  founded: string;
  location: string;
  level: string;
  website: string;
  socialMedia?: string;
  phoneNumber?: string;
  clubContact: string;
  clubDescription: string;
};

const amateurClubEmployerProfileSchema = new Schema<TAmateurClubEmployerProfile>({
  clubName: {
    type: String,
    required: true,
  },
  country: {
    type: String,
    enum: countryList,
    required: true,
  },
  address: {
    type: String,
    required: true,
  },
  founded: {
    type: String,
    required: true,
  },
  location: {
    type: String,
    required: true,
  },
  level: {
    type: String,
    required: true,
  },
  website: {
    type: String,
    required: true,
  },
  socialMedia: {
    type: String,
    required: false,
  },
  phoneNumber: {
    type: String,
    required: false,
  },
  clubContact: {
    type: String,
    required: true,
  },
  clubDescription: {
    type: String,
    required: true,
  },
});

export const AmateurClubEmployerProfile = model<TAmateurClubEmployerProfile>(
  "AmateurClubEmployerProfile",
  amateurClubEmployerProfileSchema,
  "amateurclubemps" // keeps the existing collection after the model rename
);
