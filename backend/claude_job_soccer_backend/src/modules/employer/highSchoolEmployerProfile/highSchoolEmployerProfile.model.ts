import { model, Schema } from "mongoose";
import { countryList } from "../../../shared/constant/country.constant";

export type THighSchoolEmployerProfile = {
  highSchoolName: string;
  country: (typeof countryList)[number];
  address: string;
  founded: string;
  socialMedia?: string;
  phoneNumber?: string;
  location: string;
  level: string;
  website: string;
  clubContact: string;
  clubDescription: string;
};
const highSchoolEmployerProfileSchema = new Schema<THighSchoolEmployerProfile>({
  highSchoolName: {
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

  socialMedia: {
    type: String,
    required: false,
  },
  phoneNumber: {
    type: String,
    required: false,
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
  clubContact: {
    type: String,
    required: true,
  },
  clubDescription: {
    type: String,
    required: true,
  },
});

export const HighSchoolEmployerProfile = model<THighSchoolEmployerProfile>(
  "HighSchoolEmployerProfile",
  highSchoolEmployerProfileSchema,
  "highschoolemps" // keeps the existing collection after the model rename
);
