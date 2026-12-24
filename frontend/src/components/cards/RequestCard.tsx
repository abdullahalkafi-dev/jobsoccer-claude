import React from "react";
import { User } from "lucide-react";
import { RequestCardProps } from "@/types/cards";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";

// Request Card Component
const RequestCard: React.FC<RequestCardProps> = ({
  request,
  onAccept,
  onCancel,
  isLoading = false,
}) => {
  const t = useTranslations("cards.request");
  const label = useOptionLabel();
  const senderName = `${request.senderId.firstName} ${request.senderId.lastName}`;
  const senderRole = label("role", request.senderRole);
  const { organisationName, contact } = request.senderId;
  const profileHref = `/${request.senderType === "employer" ? "employers" : "candidates"}/${request.senderId._id}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center justify-between p-4 bg-white border-b border-gray-100 hover:bg-gray-50 transition-colors">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
            {request.senderId.profileImage ? (
              <Image
                src={`${process.env.NEXT_PUBLIC_BASE_URL}${request.senderId.profileImage}`}
                alt={senderName}
                className="h-full w-full rounded-full object-cover"
                width={40}
                height={40}
              />
            ) : (
              <User size={20} className="text-gray-600" />
            )}
          </div>
        </div>
        <div>
          <h3 className="md:font-medium text-gray-900">
            <Link href={profileHref} className="hover:underline">
              {senderName}
            </Link>
          </h3>
          <p className="text-xs md:text-sm text-gray-500">{[organisationName, senderRole].filter(Boolean).join(" · ")}</p>
          {contact && (
            <p className="text-xs md:text-sm text-gray-500">
              {t("contact")} {contact}
            </p>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onCancel(request._id)}
          disabled={isLoading}
          className="px-2 sm:px-4 py-1 sm:py-2 text-xs md:text-sm text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t("decline")}
        </button>
        <button
          onClick={() => onAccept(request._id)}
          disabled={isLoading}
          className="px-2 sm:px-4 py-1 sm:py-2 text-xs md:text-sm text-white bg-blue-500 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t("accept")}
        </button>
      </div>
    </div>
  );
};

export default RequestCard;
