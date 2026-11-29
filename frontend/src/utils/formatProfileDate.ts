const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * "Team joined" and "Contract expires" are saved as `YYYY-MM-DD` (from the date picker).
 * English shows month/day/year (US style, as the client asked); es/fr use their own numeric order.
 * Older profiles hold free text ("2027", "21/01/2026"): those are shown exactly as they were typed.
 */
export function formatProfileDate(value: string | null | undefined, locale: string): string {
  if (!value) return "";
  const match = ISO_DATE.exec(value.trim());
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
