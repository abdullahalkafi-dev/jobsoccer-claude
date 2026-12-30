import { z } from "zod";

/** A web link to a player's highlights (YouTube or another site). Empty removes it. Only http and https. */
export const highlightsLinkField = z
  .string()
  .trim()
  .max(500, "The highlights link is too long")
  .refine((value) => value === "" || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(value), "Enter a full link that starts with https://")
  .optional();
