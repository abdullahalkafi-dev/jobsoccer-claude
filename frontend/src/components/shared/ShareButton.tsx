"use client";

import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Shares the public page of a candidate or an employer: the phone's share menu when there is
 * one, otherwise the link is copied. Visitors who open the link only see the public part.
 */
export function ShareButton({
  path,
  title,
  className,
}: {
  path: string;
  title?: string;
  className?: string;
}) {
  const t = useTranslations("common");

  const handleShare = async () => {
    const url = `${window.location.origin}${path}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success(t("share.linkCopied"));
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") toast.error(t("share.failed"));
    }
  };

  return (
    <Button variant="outline" className={className} onClick={handleShare}>
      <Share2 className="h-4 w-4" />
      {t("share.button")}
    </Button>
  );
}
