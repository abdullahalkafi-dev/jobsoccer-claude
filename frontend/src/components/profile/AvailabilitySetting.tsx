"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useUpdateAvailabilityMutation } from "@/redux/features/user/userApi";
import { cn } from "@/lib/utils";
import { AvailabilityBadge } from "./AvailabilityBadge";

const STATUSES = ["available", "paused"] as const;

/** The candidate chooses Available or Paused (client's two descriptions). */
export function AvailabilitySetting({ status }: { status?: "available" | "paused" }) {
  const t = useTranslations("cards.availability");
  const [chosen, setChosen] = useState<(typeof STATUSES)[number] | null>(null);
  const [save, { isLoading }] = useUpdateAvailabilityMutation();
  const current = chosen ?? status ?? "available";

  const choose = async (next: (typeof STATUSES)[number]) => {
    if (next === current) return;
    setChosen(next);
    try {
      await save(next).unwrap();
      toast.success(t("saved"));
    } catch {
      setChosen(current);
      toast.error(t("saveFailed"));
    }
  };

  return (
    <fieldset className="rounded-lg border border-gray-200 bg-white p-4" disabled={isLoading}>
      <legend className="px-1 text-sm font-semibold text-gray-900">{t("title")}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {STATUSES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={current === value}
            onClick={() => choose(value)}
            className={cn(
              "flex cursor-pointer flex-col gap-2 rounded-lg border p-3 text-left transition-colors",
              current === value ? "border-yellow-500 bg-yellow-50" : "border-gray-200 hover:bg-gray-50",
            )}
          >
            <AvailabilityBadge status={value} />
            <span className="text-sm text-gray-700">{value === "paused" ? t("pausedText") : t("availableText")}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
