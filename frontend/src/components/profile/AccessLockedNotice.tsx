"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

interface AccessLockedNoticeProps {
  name: string;
  /** Where the access request stands between the viewer and this candidate. */
  status: "not_friends" | "pending_sent" | "pending_received" | "friends";
  onRequestAccess: () => void;
  isSending: boolean;
}

/** Shown to signed-in people in place of the full profile until the candidate accepts their request. */
export function AccessLockedNotice({ name, status, onRequestAccess, isSending }: AccessLockedNoticeProps) {
  const t = useTranslations("candidates.accessLocked");
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-6 text-center">
      <Lock className="h-8 w-8 text-gray-400" />
      <h3 className="text-base font-semibold text-gray-900">{t("title")}</h3>
      {status === "pending_sent" ? (
        <p className="max-w-md text-sm text-gray-600">{t("sent", { name })}</p>
      ) : status === "pending_received" ? (
        <>
          <p className="max-w-md text-sm text-gray-600">{t("received", { name })}</p>
          <Button asChild>
            <Link href="/profile/candidate/requests">{t("openRequests")}</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="max-w-md text-sm text-gray-600">{t("text", { name })}</p>
          <Button type="button" onClick={onRequestAccess} disabled={isSending}>
            {isSending ? t("sending") : t("requestAccess")}
          </Button>
        </>
      )}
    </div>
  );
}
