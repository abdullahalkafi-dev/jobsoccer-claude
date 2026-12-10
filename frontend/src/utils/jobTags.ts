import { isPlayerRole } from "./playerRole";

/** Player jobs show only their category; staff jobs show their category and the contract type (client, round 7). */
export const jobShowsContractType = (jobCategory?: string | null): boolean => !isPlayerRole(jobCategory);
