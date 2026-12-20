import { describe, expect, it } from "vitest";
import { hideEmployerContactFromGuest, hidePosterEmailFromGuest } from "./guestView";

const employer = () => ({
  _id: "e1",
  firstName: "Real",
  lastName: "Betis",
  email: "boss@club.com",
  profileImage: "/images/logo.webp",
  profile: { clubName: "Real Betis", website: "https://betis.es", phoneNumber: "+34 600 000 000", country: "Spain" },
});

const job = () => ({
  _id: "j1",
  jobTitle: "Goalkeeper coach",
  creator: { creatorId: { _id: "e1", firstName: "Real", lastName: "Betis", email: "boss@club.com", profileImage: "/x.webp" }, creatorRole: "Professional Club" },
});

describe("employer contact details for visitors", () => {
  it("hides the e-mail and phone but keeps the organisation visible", () => {
    const seen = hideEmployerContactFromGuest(employer(), undefined) as any;
    expect(seen.email).toBeUndefined();
    expect(seen.profile.phoneNumber).toBeUndefined();
    expect(seen).toMatchObject({ firstName: "Real", profile: { clubName: "Real Betis", website: "https://betis.es", country: "Spain" } });
  });
  it("leaves a signed-in viewer's data unchanged and does not change the input", () => {
    const e = employer();
    expect(hideEmployerContactFromGuest(e, "someone")).toBe(e);
    hideEmployerContactFromGuest(e, undefined);
    expect(e.email).toBe("boss@club.com");
  });
});

describe("job poster e-mail for visitors", () => {
  it("removes the poster's e-mail from one job or a list, keeping the rest", () => {
    const one = hidePosterEmailFromGuest(job(), undefined) as any;
    expect(one.creator.creatorId.email).toBeUndefined();
    expect(one.creator.creatorId.firstName).toBe("Real");
    expect(one.creator.creatorRole).toBe("Professional Club");
    const many = hidePosterEmailFromGuest([job(), job()], undefined) as any[];
    expect(many.every((j) => j.creator.creatorId.email === undefined)).toBe(true);
  });
  it("keeps it for signed-in viewers, and tolerates empty values", () => {
    const j = job();
    expect(hidePosterEmailFromGuest(j, "u1")).toBe(j);
    expect(hidePosterEmailFromGuest(null, undefined)).toBeNull();
    expect(hidePosterEmailFromGuest({ _id: "x" }, undefined)).toEqual({ _id: "x" });
  });
});
