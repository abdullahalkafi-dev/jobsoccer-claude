import { describe, expect, it } from "vitest";
import { CandidateRole } from "../../user/user.interface";
import { getProfileEntry } from "../../profile/profile.registry";
import { getCandidateModel } from "../../../shared/util/getCandidateModel";
import { ProfessionalPlayerProfile } from "../professionalPlayerProfile/professionalPlayerProfile.model";
import { SemiProfessionalPlayerProfile } from "./semiProfessionalPlayerProfile.model";

describe("Semi-Professional player", () => {
  it("has the same fields as a professional player but its own collection", () => {
    expect(Object.keys(SemiProfessionalPlayerProfile.schema.paths).sort()).toEqual(
      Object.keys(ProfessionalPlayerProfile.schema.paths).sort()
    );
    expect(SemiProfessionalPlayerProfile.collection.name).toBe("semiprofessionalplayercans");
    expect(SemiProfessionalPlayerProfile.collection.name).not.toBe(ProfessionalPlayerProfile.collection.name);
  });

  it("is found by role in the registry and the model lookup", () => {
    expect(CandidateRole.SEMI_PROFESSIONAL_PLAYER).toBe("Semi-Professional Player");
    expect(getProfileEntry("candidate", "Semi-Professional Player")?.model).toBe(SemiProfessionalPlayerProfile);
    expect(getCandidateModel("Semi-Professional Player")).toBe(SemiProfessionalPlayerProfile);
  });
});
