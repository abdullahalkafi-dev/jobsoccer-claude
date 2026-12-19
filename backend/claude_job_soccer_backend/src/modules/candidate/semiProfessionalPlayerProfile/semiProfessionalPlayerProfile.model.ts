import { model } from "mongoose";
import { professionalPlayerProfileSchema } from "../professionalPlayerProfile/professionalPlayerProfile.model";

/**
 * Semi-Professional player: exactly the fields of a Professional player (client, 2026-12), kept in
 * its own collection so the two groups never mix. The create/update validators are the
 * professional ones (see profile.registry.ts).
 */
export const SemiProfessionalPlayerProfile = model(
  "SemiProfessionalPlayerProfile",
  professionalPlayerProfileSchema,
  "semiprofessionalplayercans"
);
