type TJobPoster = { firstName?: string; lastName?: string; organisationName?: string } | null | undefined;

/** A job shows the club, school or university that posted it; the contact person's name only when it has none (and for agents). */
export const jobPosterName = (poster: TJobPoster): string =>
  poster?.organisationName?.trim() || `${poster?.firstName || ""} ${poster?.lastName || ""}`.trim();

/** Two letters for the logo placeholder: "Barca" -> "BA", "Riverside High School" -> "RH". */
export const jobPosterInitials = (poster: TJobPoster): string => {
  const words = jobPosterName(poster).split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0];
  return letters.toUpperCase();
};
