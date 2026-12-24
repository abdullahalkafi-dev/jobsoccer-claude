import React, { useState } from "react";
import { User } from "lucide-react";
import Image from "next/image";
import { AcceptedRequestCardProps } from "@/types/cards";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";
import { toast } from "sonner";
import { useRemoveAccessMutation } from "@/redux/features/friend/friendListApi";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Accepted Request Card Component
const AcceptedRequestCard: React.FC<AcceptedRequestCardProps> = ({
  request,
}) => {
  const t = useTranslations("cards.request");
  const label = useOptionLabel();
  const friendName = request.firstName + " " + request.lastName;
  const friendRole = request.role ? label("role", request.role) : t("user");
  const profileHref = `/${request.userType === "employer" ? "employers" : "candidates"}/${request._id}`;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removeAccess, { isLoading: isRemoving }] = useRemoveAccessMutation();

  const handleRemove = async () => {
    try {
      await removeAccess(request._id).unwrap();
      toast.success(t("accessRemoved"));
    } catch {
      toast.error(t("removeFailed"));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center justify-between p-4 bg-white border-b border-gray-100 hover:bg-gray-50 transition-colors">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
            {request.profileImage ? (
              <Image
                src={`${process.env.NEXT_PUBLIC_BASE_URL}${request.profileImage}`}
                alt={friendName}
                width={40}
                height={40}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <User size={20} className="text-gray-600" />
            )}
          </div>
        </div>
        <div>
          <h3 className="font-medium text-gray-900">{friendName}</h3>
          <p className="text-sm text-gray-500">{friendRole}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={isRemoving}
          className="px-2 sm:px-4 py-1 sm:py-2 text-xs md:text-sm text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t("removeAccess")}
        </button>
        <Link
          href={profileHref}
          className="px-2 sm:px-4 py-1 sm:py-2 text-xs md:text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 transition-colors"
        >
          {t("viewProfile")}
        </Link>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("removeTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("removeText", { name: friendName })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("keepAccess")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemove} className="bg-red-500 hover:bg-red-600 focus:ring-red-500 text-white">
              {t("removeAccess")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AcceptedRequestCard;
