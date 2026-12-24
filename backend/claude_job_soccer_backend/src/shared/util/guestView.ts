/**
 * What a visitor without an account may see of a candidate.
 *
 * Client decision (2026-12-17 option B, confirmed 2026-12-20 question 7 option B): a visitor only sees
 * the mini profile: name, photo, position and country. Everything else (contact details, birth date,
 * CV, videos, experience, education, licences, other sports details) needs an account. Player cards also show
 * age, height and foot (client, 2026-12-23): the visitor gets the age in years, never the birth date. Signed-in viewers are not changed
 * here; the privacy modes (category 2) will refine what each signed-in viewer sees.
 *
 * One rule for every door (search, featured list, candidate page, user page), so a field
 * cannot stay open in one place. The test next to this file checks every candidate model:
 * a new contact-like field fails the test until it is classified here.
 */

/** Fields of the user record a visitor never gets. */
export const GUEST_HIDDEN_USER_FIELDS = ["email"] as const;

/** Fields of a candidate profile a visitor never gets. */
export const GUEST_HIDDEN_PROFILE_FIELDS = ["phoneNumber", "dateOfBirth", "socialMedia"] as const;

/**
 * The only profile fields a visitor gets (the mini profile). A field not on this list is hidden, so a
 * new field is private until someone decides to show it. Ids and dates are kept for the page to work.
 */
export const GUEST_VISIBLE_PROFILE_FIELDS = ["_id", "id", "userId", "createdAt", "updatedAt", "position", "country", "nationality", "placeOfBirth", "height", "foot"] as const;

/** Contact-like profile fields that visitors may see on purpose (shown as a location on the cards). */
export const GUEST_ALLOWED_PERSONAL_FIELDS = ["placeOfBirth"] as const;

/** Credential fields (licence number and link) hidden from visitors. */
export const GUEST_HIDDEN_CREDENTIAL_FIELDS = ["credentialId", "credentialUrl"] as const;

type Loose = Record<string, any>;

/** Whole years since the birth date, or null when it is missing or not a real age. */
export const ageInYears = (dateOfBirth: unknown, today: Date = new Date()): number | null => {
  if (!dateOfBirth) return null;
  const born = new Date(dateOfBirth as string | Date);
  if (Number.isNaN(born.getTime())) return null;
  let age = today.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < born.getUTCMonth() ||
    (today.getUTCMonth() === born.getUTCMonth() && today.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 100 ? age : null;
};

export const isGuest = (viewerId?: string): boolean => !viewerId;

/** A candidate as returned by the candidate and user routes: user fields plus `profile`, `resume`. */
export const hideFromGuest = <T extends object>(candidate: T, viewerId?: string): T => {
  if (!isGuest(viewerId)) return candidate;

  const copy: Loose = { ...candidate };
  for (const field of GUEST_HIDDEN_USER_FIELDS) delete copy[field];

  if (copy.profile && typeof copy.profile === "object") {
    const full: Loose = copy.profile;
    const profile: Loose = {};
    for (const field of GUEST_VISIBLE_PROFILE_FIELDS) if (field in full) profile[field] = full[field];
    // Only players have a preferred foot; staff ages stay private
    const age = "foot" in full ? ageInYears(full.dateOfBirth) : null;
    if (age !== null) profile.age = age;
    if ("videos" in full) profile.videos = [];
    copy.profile = profile;
  }

  if ("resume" in copy) copy.resume = null;
  return copy as T;
};

/** Licence and certificate records: a visitor does not get the licence number or its link. */
export const hideCredentialNumbersFromGuest = <T extends object>(records: T[], viewerId?: string): T[] => {
  if (!isGuest(viewerId)) return records;
  return records.map((record) => {
    const copy: Loose = { ...record };
    for (const field of GUEST_HIDDEN_CREDENTIAL_FIELDS) delete copy[field];
    return copy as T;
  });
};

/**
 * A job (or a list of jobs) as returned by the job routes: the employer who posted it comes with
 * `creator.creatorId` populated. A visitor does not get that employer's e-mail address.
 */
export const hidePosterEmailFromGuest = <T>(jobs: T, viewerId?: string): T => {
  if (!isGuest(viewerId) || jobs === null || jobs === undefined) return jobs;
  const strip = (job: unknown): unknown => {
    if (!job || typeof job !== "object") return job;
    const copy: Loose = { ...(job as Loose) };
    const poster = copy.creator?.creatorId;
    if (poster && typeof poster === "object" && "email" in poster) {
      const { email: _email, ...rest } = poster as Loose;
      copy.creator = { ...copy.creator, creatorId: rest };
    }
    return copy;
  };
  return (Array.isArray(jobs) ? jobs.map(strip) : strip(jobs)) as T;
};

/** An employer's contact details a visitor does not get. The organisation's name, logo, website and basics stay visible. */
export const GUEST_HIDDEN_EMPLOYER_USER_FIELDS = ["email"] as const;
export const GUEST_HIDDEN_EMPLOYER_PROFILE_FIELDS = ["phoneNumber"] as const;

export const hideEmployerContactFromGuest = <T extends object>(employer: T, viewerId?: string): T => {
  if (!isGuest(viewerId)) return employer;
  const copy: Loose = { ...employer };
  for (const field of GUEST_HIDDEN_EMPLOYER_USER_FIELDS) delete copy[field];
  if (copy.profile && typeof copy.profile === "object") {
    const profile: Loose = { ...copy.profile };
    for (const field of GUEST_HIDDEN_EMPLOYER_PROFILE_FIELDS) delete profile[field];
    copy.profile = profile;
  }
  return copy as T;
};
