import { describe, expect, it } from "vitest";
import { CandidateRole } from "../../modules/user/user.interface";
import { getCandidateModel } from "./getCandidateModel";
import {
  GUEST_ALLOWED_PERSONAL_FIELDS,
  GUEST_HIDDEN_PROFILE_FIELDS,
  ageInYears,
  toMiniProfile,
} from "./guestView";

const candidate = () => ({
  _id: "u1",
  firstName: "Ana",
  lastName: "Silva",
  email: "ana@example.com",
  profileImage: "/images/ana.webp",
  role: "Professional Player",
  profileQuality: { stars: 5 },
  profile: {
    position: "Striker",
    country: "Brazil",
    placeOfBirth: "Recife",
    phoneNumber: "+5511999999999",
    dateOfBirth: "2001-02-03",
    socialMedia: "https://instagram.com/ana",
    videos: [{ url: "/videos/a.mp4", kind: "Highlights" }],
  },
  resume: { fileName: "cv.pdf", url: "/docs/cv.pdf" },
});

describe("the 60-second preview", () => {
  const withPreview = (dateOfBirth?: string) => {
    const full = candidate();
    Object.assign(full.profile, {
      dateOfBirth,
      videos: [{ _id: "v1", kind: "Highlights", url: "videos/full.mp4", durationSeconds: 170, previewUrl: "videos/preview-1.mp4", captionsUrl: "captions/full.vtt", previewCaptions: { en: "captions/preview-1.en.vtt" } }],
    });
    return full;
  };

  it("a signed-in user gets the first minute of an adult's video, never the full file", () => {
    const seen = toMiniProfile(withPreview("2001-02-03"), { previews: true }) as any;
    expect(seen.profile.videos).toEqual([expect.objectContaining({ url: "videos/preview-1.mp4", durationSeconds: 60, isPreview: true, captionsUrl: "captions/preview-1.en.vtt" })]);
    expect(seen.profile.videoKinds).toEqual(["Highlights"]);
    expect(JSON.stringify(seen)).not.toMatch(/full\.mp4|full\.vtt/);
  });

  it("a visitor gets none", () => {
    expect((toMiniProfile(withPreview("2001-02-03")) as any).profile.videos).toEqual([]);
  });

  it("none for a candidate under 18 or of unknown age", () => {
    const recent = `${new Date().getUTCFullYear() - 15}-01-01`;
    for (const born of [recent, undefined]) {
      const seen = toMiniProfile(withPreview(born), { previews: true }) as any;
      expect(seen.profile.videos).toEqual([]);
      expect(seen.profile.hasVideo).toBe(true);
    }
  });
});

describe("toMiniProfile", () => {
  it("keeps name, photo and card details for a visitor", () => {
    const seen = toMiniProfile(candidate());
    expect(seen).toMatchObject({ firstName: "Ana", lastName: "Silva", profileImage: "/images/ana.webp", role: "Professional Player" });
    expect(seen.profile).toMatchObject({ position: "Striker", country: "Brazil", placeOfBirth: "Recife" });
  });

  it("removes contact details, birth date, CV and videos for a visitor", () => {
    const seen = toMiniProfile(candidate());
    expect(seen).not.toHaveProperty("email");
    expect(seen.profile).not.toHaveProperty("phoneNumber");
    expect(seen.profile).not.toHaveProperty("dateOfBirth");
    expect(seen.profile).not.toHaveProperty("socialMedia");
    expect(seen.profile.videos).toEqual([]);
    expect((seen.profile as any).hasVideo).toBe(true);
    expect(seen.resume).toBeNull();
    expect(JSON.stringify(seen)).not.toMatch(/ana@example|5511999|2001-02-03|cv\.pdf|a\.mp4|instagram/);
  });

  it("gives a visitor only the mini profile: name, photo, position and country", () => {
    const full = candidate();
    Object.assign(full.profile, { club: "FC Test", league: "Premier", agent: "J. Agent", weight: 75, division: "2", bio: "long text", experience: [{ club: "X" }] });
    const seen = toMiniProfile(full);
    expect(Object.keys(seen.profile).sort()).toEqual(["country", "hasVideo", "placeOfBirth", "position", "videoKinds", "videos"]);
    expect(seen.profile.videos).toEqual([]);
    expect(JSON.stringify(seen)).not.toMatch(/FC Test|Premier|J\. Agent|long text/);
  });

  it("says when there is no video", () => {
    const seen = toMiniProfile({ _id: "u4", profile: { videos: [] } }) as any;
    expect(seen.profile.hasVideo).toBe(false);
  });

  it("shows a visitor a player's age, height and foot, never the birth date", () => {
    const full = candidate();
    Object.assign(full.profile, { height: { size: 5.7, unit: "ft" }, foot: "Right" });
    const seen = toMiniProfile(full) as any;
    expect(seen.profile).toMatchObject({ height: { size: 5.7, unit: "ft" }, foot: "Right", age: ageInYears("2001-02-03") });
    expect(JSON.stringify(seen)).not.toMatch(/2001-02-03|dateOfBirth/);
  });

  it("does not show the age of staff", () => {
    expect(toMiniProfile(candidate()).profile).not.toHaveProperty("age");
  });

  it("counts whole years and refuses impossible dates", () => {
    const today = new Date("2026-12-24T12:00:00Z");
    expect(ageInYears("2001-12-24", today)).toBe(25);
    expect(ageInYears("2001-12-25", today)).toBe(24);
    expect(ageInYears(undefined, today)).toBeNull();
    expect(ageInYears("not a date", today)).toBeNull();
    expect(ageInYears("2030-01-01", today)).toBeNull();
  });

  it("a field nobody classified stays hidden from a visitor", () => {
    const seen = toMiniProfile({ _id: "u9", profile: { position: "GK", brandNewField: "secret" } });
    expect(seen.profile).toEqual({ position: "GK" });
  });

  it("does not change the original object", () => {
    const original = candidate();
    toMiniProfile(original);
    expect(original.email).toBe("ana@example.com");
    expect(original.profile.phoneNumber).toBe("+5511999999999");
  });

  it("handles a candidate without a profile or resume field", () => {
    expect(toMiniProfile({ _id: "u2", email: "x@y.z", profile: null })).toEqual({ _id: "u2", profile: null });
    expect(toMiniProfile({ _id: "u3", firstName: "Bo" })).toEqual({ _id: "u3", firstName: "Bo" });
  });
});

describe("every candidate type is classified", () => {
  // A field that looks like contact data must be on the hidden list or on the allowed list.
  const looksPersonal = /phone|e-?mail|birth|dob|resume|\bcv\b|social|address|whatsapp|contact/i;
  const roles = [
    CandidateRole.PROFESSIONAL_PLAYER,
    CandidateRole.AMATEUR_PLAYER,
    CandidateRole.HIGH_SCHOOL,
    CandidateRole.COLLEGE_UNIVERSITY,
    CandidateRole.ON_FIELD_STAFF,
    CandidateRole.OFFICE_STAFF,
  ];

  it.each(roles)("%s: contact-like fields are classified", (role) => {
    const paths = Object.keys(getCandidateModel(role).schema.paths).filter((p) => !p.includes("."));
    const unclassified = paths.filter(
      (p) =>
        looksPersonal.test(p) &&
        !(GUEST_HIDDEN_PROFILE_FIELDS as readonly string[]).includes(p) &&
        !(GUEST_ALLOWED_PERSONAL_FIELDS as readonly string[]).includes(p),
    );
    expect(unclassified).toEqual([]);
  });

  it.each(roles)("%s: every hidden profile field really exists or is optional", (role) => {
    // Guards against a typo in the hidden list: at least one candidate type must have each field.
    const all = new Set(roles.flatMap((r) => Object.keys(getCandidateModel(r).schema.paths)));
    for (const field of GUEST_HIDDEN_PROFILE_FIELDS) expect(all.has(field)).toBe(true);
  });
});
