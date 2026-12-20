"use client";

import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useAuthCheck } from "@/hooks/useAuthCheck";

/**
 * Shown to visitors who are not signed in, where a part of the page is kept for members
 * (videos, CV, contact details). It tells them the part exists, instead of leaving an empty
 * space that looks like "this person has nothing". Signed-in users never see it.
 */
export function GuestLockNotice({ kind }: { kind: "candidate" | "employer" }) {
  const t = useTranslations("common");
  const { isAuthenticated, handleLogin, handleSignup } = useAuthCheck();
  if (isAuthenticated) return null;

  return (
    <div className="mt-4 flex flex-col items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-6 text-center">
      <Lock className="h-8 w-8 text-gray-400" />
      <h3 className="text-base font-semibold text-gray-900">{t("guestLock.title")}</h3>
      <p className="max-w-md text-sm text-gray-600">{t(kind === "candidate" ? "guestLock.candidate" : "guestLock.employer")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={handleLogin}>
          {t("loginRequired.login")}
        </Button>
        <Button type="button" variant="outline" onClick={handleSignup}>
          {t("loginRequired.signup")}
        </Button>
      </div>
    </div>
  );
}
