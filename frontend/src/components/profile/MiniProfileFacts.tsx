"use client";

import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";
import type { ICandidate } from "@/types/user";
import { ageFrom, formatHeight } from "@/utils/playerFacts";
import { isPlayerRole } from "@/utils/playerRole";

/** The mini profile (client): position and country, and for players age, height and foot. */
export function MiniProfileFacts({ candidate }: { candidate: ICandidate }) {
  const t = useTranslations("candidates.detail");
  const label = useOptionLabel();
  const { profile, role } = candidate;
  const player = isPlayerRole(role);
  const age = player ? profile?.age ?? ageFrom(profile?.dateOfBirth) : null;

  const facts = [
    { key: "position", value: profile?.position && label("position", profile.position) },
    { key: "nationality", value: profile?.nationality && label("country", profile.nationality) },
    { key: "country", value: profile?.country && label("country", profile.country) },
    { key: "age", value: age === null ? "" : String(age) },
    { key: "height", value: player ? formatHeight(profile?.height, (unit) => label("unit", unit)) : "" },
    { key: "foot", value: player && profile?.foot ? label("foot", profile.foot) : "" },
  ].filter((fact) => fact.value);
  if (facts.length === 0) return null;

  return (
    <dl className="mb-4 grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-3 sm:p-6">
      {facts.map((fact) => (
        <div key={fact.key}>
          <dt className="mb-1 text-xs text-gray-500 sm:text-sm">{t(fact.key)}</dt>
          <dd className="text-sm font-medium text-gray-900 sm:text-base">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
