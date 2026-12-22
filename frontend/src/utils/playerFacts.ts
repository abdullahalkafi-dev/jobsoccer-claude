import type { Height } from "@/types/user";

/** Whole years since the birth date, or null when the date is missing or not a real date. */
export const ageFrom = (dateOfBirth?: string | null, today: Date = new Date()): number | null => {
  if (!dateOfBirth) return null;
  const born = new Date(dateOfBirth);
  if (Number.isNaN(born.getTime())) return null;
  let age = today.getFullYear() - born.getFullYear();
  const beforeBirthday =
    today.getMonth() < born.getMonth() || (today.getMonth() === born.getMonth() && today.getDate() < born.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 100 ? age : null;
};

/**
 * Height as players type it. Feet are entered as "5.7" (5 ft 7 in, see the form's example), so they are shown
 * as 5'7; 6 becomes 6'0. Other units keep the number and the (translated) unit: "183 cm".
 */
export const formatHeight = (height?: Partial<Height> | null, unitLabel: (unit: string) => string = (u) => u): string | null => {
  const size = height?.size;
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return null;
  const unit = height?.unit || "ft";
  if (unit === "ft") {
    const [feet, inches = "0"] = String(size).split(".");
    return `${feet}'${inches}`;
  }
  return `${size} ${unitLabel(unit)}`;
};
