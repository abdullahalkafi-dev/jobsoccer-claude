import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Available (green) or Paused (orange), on candidate cards and profiles. */
export function AvailabilityBadge({ status, className }: { status?: "available" | "paused"; className?: string }) {
  const t = useTranslations("cards.availability");
  const paused = status === "paused";
  return (
    <span
      title={paused ? t("pausedText") : t("availableText")}
      className={cn(
        "inline-block w-fit rounded-full px-2 py-0.5 text-xs font-medium",
        paused ? "bg-orange-100 text-orange-800" : "bg-green-100 text-green-800",
        className,
      )}
    >
      {paused ? t("paused") : t("available")}
    </span>
  );
}
