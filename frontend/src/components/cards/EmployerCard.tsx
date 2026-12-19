import React from "react";
import { Briefcase, MapPin, ShieldCheck, UserRoundPlus, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "../ui/button";
import { StartChatButton } from "../messaging/StartChatButton";
import { IEmployer } from "@/types/user";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { useAuthCheck } from "@/hooks/useAuthCheck";
import { LoginRequiredModal } from "../modals/LoginRequiredModal";
import {
  useFollowUserMutation,
  useUnfollowUserMutation,
} from "@/redux/features/follow/followApi";
import { useAppDispatch } from "@/redux/hooks";
import {
  addToFollowing,
  removeFromFollowing,
} from "@/redux/features/follow/followSlice";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { employerHasField, employerName as organisationName } from "@/utils/employerRole";

export function EmployerCard({ employer }: { employer: IEmployer }) {
  const t = useTranslations("cards.employer");
  const dispatch = useAppDispatch();
  const { checkAuth, showLoginModal, handleLogin, handleSignup, handleCloseModal } =
    useAuthCheck();

  const [followEmployer, { isLoading: isFollowLoading }] =
    useFollowUserMutation();
  const [unfollowEmployer, { isLoading: isUnfollowLoading }] =
    useUnfollowUserMutation();

  // Local state for optimistic updates
  const [localIsFollowing, setLocalIsFollowing] = React.useState<
    boolean | null
  >(null);
  const [localFollowerCount, setLocalFollowerCount] = React.useState<
    number | null
  >(null);

  // Use local state if available, otherwise use API data
  const isFollowing = localIsFollowing ?? employer.isFollowing ?? false;
  const followerCount = localFollowerCount ?? employer?.followerCount ?? 0;
  const isLoading = isFollowLoading || isUnfollowLoading;
  // A logo file that is missing on the server falls back to the initials avatar
  const [logoFailed, setLogoFailed] = React.useState(false);

  const handleFollow = async () => {
    if (
      !checkAuth(async () => {
        await handleFollowLogic();
      })
    ) {
      return;
    }
  };

  const handleFollowLogic = async () => {
    const previousState = isFollowing;
    const previousCount = followerCount;

    try {
      // Optimistic update
      setLocalIsFollowing(!isFollowing);

      if (isFollowing) {
        // Unfollow
        await unfollowEmployer(employer._id).unwrap();
        dispatch(removeFromFollowing(employer._id));
        toast.success(t("unfollowed"));
        setLocalFollowerCount(
          isFollowing ? followerCount - 1 : followerCount + 1,
        );
      } else {
        // Follow
        await followEmployer(employer._id).unwrap();
        dispatch(addToFollowing(employer._id));
        toast.success(t("followed"));
        setLocalFollowerCount(
          isFollowing ? followerCount - 1 : followerCount + 1,
        );
      }
    } catch (error) {
      // Revert on error
      setLocalIsFollowing(previousState);
      setLocalFollowerCount(previousCount);
      const err = error as { data?: { message?: string } };
      toast.error(
        err?.data?.message ||
          (isFollowing ? t("unfollowFailed") : t("followFailed")),
      );
    }
  };
  // Get profile image URL
  const getEmployerLogoUrl = () => {
    if (employer?.profileImage) {
      return `${process.env.NEXT_PUBLIC_BASE_URL}${employer.profileImage}`;
    }
    return null;
  };

  const logoUrl = getEmployerLogoUrl();
  const employerName = `${employer?.firstName || ""} ${
    employer?.lastName || ""
  }`.trim();
  const firstNameInitial = employer?.firstName?.charAt(0)?.toUpperCase() || "";
  const lastNameInitial = employer?.lastName?.charAt(0)?.toUpperCase() || "";

  return (
    <div className="@container bg-white rounded-xl p-3 shadow-sm border border-gray-200 flex flex-col h-full">
      <div className="flex flex-wrap items-start content-start gap-3 flex-1 pb-3">
        <Link href={`/employers/${employer._id}`} className="shrink-0">
          {logoUrl && !logoFailed ? (
            <div className="w-14 h-14 rounded-full overflow-hidden border border-gray-200 bg-white hover:opacity-80 transition-opacity">
              <Image
                src={logoUrl}
                alt={t("logoAlt", { name: employerName })}
                width={56}
                height={56}
                className="w-full h-full object-cover"
                onError={() => setLogoFailed(true)}
              />
            </div>
          ) : (
            <Avatar className="w-14 h-14 hover:opacity-80 transition-opacity">
              <AvatarFallback className="text-base font-semibold bg-black text-white">
                {firstNameInitial}
                {lastNameInitial}
              </AvatarFallback>
            </Avatar>
          )}
        </Link>
        <div className="flex-1 min-w-0">
          <Link href={`/employers/${employer._id}`} className="hover:underline">
            <h3 className="font-semibold text-gray-900 leading-snug line-clamp-2">
              {organisationName(employer?.role, employer?.profile) || t("unknownClub")}
            </h3>
          </Link>
          <div className="flex items-center gap-1 text-gray-500 text-xs mt-1">
            <MapPin className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {(employerHasField(employer?.role, "location") ? employer?.profile?.location : employer?.profile?.country) || t("notAvailable")}
            </span>
          </div>
          <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-green-500 px-2 py-0.5 text-xs text-green-600">
            <ShieldCheck className="w-3 h-3" />
            {t("verified")}
          </span>
        </div>
        <div className="shrink-0 border-l border-gray-200 pl-3 space-y-3 text-xs text-gray-500 @max-[19rem]:flex @max-[19rem]:w-full @max-[19rem]:justify-around @max-[19rem]:space-y-0 @max-[19rem]:border-l-0 @max-[19rem]:border-t @max-[19rem]:pl-0 @max-[19rem]:pt-2 @max-[19rem]:text-center">
          <div>
            <p className="flex items-center gap-1 text-sm font-bold text-gray-900">
              <Briefcase className="w-4 h-4" />
              {employer?.activeJobCount || 0}
            </p>
            <p>{t("jobPosts")}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-sm font-bold text-gray-900">
              <Users className="w-4 h-4" />
              {followerCount}
            </p>
            <p>{t("followersShort")}</p>
          </div>
        </div>
      </div>

      {/* Footer - Always at bottom */}
      <div className="border-t border-gray-200 pt-3 flex gap-2 items-center mt-auto">
        <Button
          onClick={handleFollow}
          disabled={isLoading}
          variant="outline"
          className={`flex-1 min-w-0 hover:scale-105 transition-transform duration-200 font-semibold px-3 py-2 whitespace-normal h-auto min-h-9 ${
            isFollowing ? "bg-green-50 border-green-500 text-green-700" : ""
          }`}
        >
          {isLoading ? (
            <>{isFollowing ? t("unfollowing") : t("following")}</>
          ) : (
            <>
              <UserRoundPlus />
              {isFollowing ? t("unfollow") : t("follow")}
            </>
          )}
        </Button>
        <StartChatButton
          userId={employer._id}
          userName={employerName}
          className="flex-1 min-w-0 hover:scale-105 transition-transform duration-200 font-semibold px-3 py-3"
        />
      </div>

      {/* Login Required Modal */}
      <LoginRequiredModal
        isOpen={showLoginModal}
        onClose={handleCloseModal}
        onLogin={handleLogin}
        onSignup={handleSignup}
        message={t("loginMessage")}
      />
    </div>
  );
}
