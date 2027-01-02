"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { BadgeCheck, Mail, XCircle, UserPlus, UserMinus } from "lucide-react";
import Image from "next/image";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import {
  useCheckFriendshipStatusQuery,
  useSendFriendRequestMutation,
} from "@/redux/features/user/userApi";
import {
  useFollowUserMutation,
  useUnfollowUserMutation,
} from "@/redux/features/follow/followApi";
import { ProfileSkeleton } from "@/components/skeleton/ProfileSkeleton";
import { AccessLockedNotice } from "@/components/profile/AccessLockedNotice";
import { MiniProfileFacts } from "@/components/profile/MiniProfileFacts";
import { AvailabilityBadge } from "@/components/profile/AvailabilityBadge";
import ExperienceSection from "@/components/profile/ExperienceSection";
import CertificateSection from "@/components/profile/CertificateSection";
import EducationSection from "@/components/profile/EducationSection";
import VideoSection from "@/components/profile/VideoSection";
import AnalyticsSection from "@/components/profile/AnalyticsSection";
import InterviewAssessmentCard from "@/components/ai/InterviewAssessmentCard";
import { useGetCandidateAssessmentQuery } from "@/redux/features/aiEvaluation/aiEvaluationApi";
import { useAppSelector } from "@/redux/hooks";
import { StartChatButton } from "@/components/messaging/StartChatButton";
import { ShareButton } from "@/components/shared/ShareButton";
import { useGetCandidateByIdQuery } from "@/redux/features/candidate/candidateApi";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import ResumeDownloadButton from "@/components/profile/ResumeDownloadButton";
import { QualityStars } from "@/features/profileQuality/QualityStars";
import { candidateHasField } from "@/utils/playerRole";
import { GuestLockNotice } from "@/components/shared/GuestLockNotice";

export default function UserProfilePage() {
  const t = useTranslations("candidates.detail");
  const label = useOptionLabel();
  const params = useParams();
  const userId = params?.id as string;
  const currentUser = useAppSelector((state) => state.auth.user);
  const isGuest = !useAppSelector((state) => state.auth.token);

  // Check if viewing own profile
  const isOwnProfile = currentUser?._id === userId;

  // Fetch user data
  const {
    data: userData,
    isLoading: isLoadingUser,
    error: userError,
  } = useGetCandidateByIdQuery(userId, {
    skip: !userId,
    // The candidate may have accepted or removed the access since the last visit
    refetchOnMountOrArgChange: true,
  });

  // Check friendship status (skip if not logged in to avoid 401 console error)
  const { data: friendshipData, isLoading: isLoadingFriendship } =
    useCheckFriendshipStatusQuery(userId, {
      skip: !userId || !currentUser,
      refetchOnMountOrArgChange: true,
    });

  // Send friend request mutation
  const [sendFriendRequest, { isLoading: isSendingRequest }] =
    useSendFriendRequestMutation();

  // Follow/Unfollow mutations
  const [followCandidate, { isLoading: isFollowLoading }] =
    useFollowUserMutation();
  const [unfollowCandidate, { isLoading: isUnfollowLoading }] =
    useUnfollowUserMutation();

  // Local state for optimistic updates
  const [localIsFollowing, setLocalIsFollowing] = useState<
    boolean | null
  >(null);
  const [localFollowerCount, setLocalFollowerCount] = useState<
    number | null
  >(null);

  const user = userData?.data;

  // Use local state if available, otherwise use API data
  const isFollowing = localIsFollowing ?? user?.isFollowing ?? false;
  const followerCount = localFollowerCount ?? user?.followerCount ?? 0;
  const isFollowMutating = isFollowLoading || isUnfollowLoading;

  // Handle follow/unfollow
  const handleFollowToggle = async () => {
    if (!currentUser) {
      toast.error(t("loginToFollow"));
      return;
    }

    const previousState = isFollowing;
    const previousCount = followerCount;

    try {
      // Optimistic update
      setLocalIsFollowing(!isFollowing);
      setLocalFollowerCount(
        isFollowing ? followerCount - 1 : followerCount + 1
      );

      if (isFollowing) {
        // Unfollow
        await unfollowCandidate(userId).unwrap();
        toast.success(t("unfollowed"));
      } else {
        // Follow
        await followCandidate(userId).unwrap();
        toast.success(t("followed"));
      }
    } catch (error) {
      // Revert on error
      setLocalIsFollowing(previousState);
      setLocalFollowerCount(previousCount);
      const err = error as { data?: { message?: string } };
      toast.error(
        err?.data?.message ||
        (isFollowing ? t("unfollowFailed") : t("followFailed"))
      );
    }
  };
  // The server decides who gets the full profile (modules/profileAccess) and sends only the mini profile otherwise.
  const hasAccess = !!user?.hasFullAccess;
  // The interview evaluation needs an accepted request; an application to a job does not open it
  const areFriends = friendshipData?.data?.areFriends || false;
  const isAdmin = (currentUser?.userType as string) === "admin" || currentUser?.role === "admin";
  const seesAssessment = areFriends || isAdmin || isOwnProfile;

  // Interview assessment applies to on-field and office staff
  const isOnFieldStaffCandidate =
    userData?.data?.role === "On field staff" || userData?.data?.role === "Office Staff";
  const { data: assessment, isLoading: isLoadingAssessment } = useGetCandidateAssessmentQuery(userId, {
    skip: !userId || !currentUser || !seesAssessment || !isOnFieldStaffCandidate,
  });

  // Handle friend request
  const handleRequestAccess = async () => {
    try {
      await sendFriendRequest(userId).unwrap();
      toast.success(t("friendRequestSent"));
    } catch (error) {
      const err = error as { data?: { message?: string } };
      toast.error(err?.data?.message || t("friendRequestFailed"));
    }
  };

  // Prepare display data
  const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "";
  const displayName = user
    ? `${user.firstName} ${user.lastName}`.trim()
    : t("user");

  const displayAvatar = user?.profileImage
    ? `${BASE_URL}${user.profileImage}`
    : null;

  const displayBanner = user?.bannerImage
    ? `${BASE_URL}${user.bannerImage}`
    : null;

  const displayRole = label("role", user?.role);

  // Get verification status
  const verificationStatus = user?.adminVerificationStatus;

  // Loading state
  if (isLoadingUser || isLoadingFriendship) {
    return <ProfileSkeleton />;
  }

  // Error state
  if (userError || !user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardContent className="p-6 text-center">
            <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {t("notFoundTitle")}
            </h3>
            <p className="text-gray-600">
              {t("notFoundText")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 container mx-auto relative">
      {/* Banner Section - Always Visible */}
      <div className="relative mb-6 sm:mb-8 h-40 sm:h-48 md:h-64 rounded-lg sm:rounded-2xl overflow-hidden bg-linear-to-r from-yellow-50 to-yellow-500">
        {displayBanner && (
          <Image
            src={displayBanner}
            alt={t("bannerAlt")}
            fill
            className="object-cover"
          />
        )}
      </div>

      {/* Profile Avatar - Always Visible */}
      <div className="relative -mt-20 sm:-mt-24 md:-mt-32 mb-6 sm:mb-8 px-2 sm:px-4">
        <div className="flex items-end gap-4">
          <div className="relative">
            {displayAvatar ? (
              <div className="w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 rounded-full overflow-hidden border-4 border-white shadow-lg bg-white mx-auto sm:mx-0">
                <Image
                  src={displayAvatar}
                  alt={displayName}
                  width={160}
                  height={160}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <Avatar className="w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 border-4 border-white shadow-lg mx-auto sm:mx-0">
                <AvatarFallback className="text-2xl sm:text-3xl md:text-4xl font-medium bg-linear-to-br from-yellow-50 to-yellow-500">
                  {user?.firstName?.charAt(0)}
                  {user?.lastName?.charAt(0)}
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
      </div>

      {/* Profile Info - Always Visible */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-4 justify-between mb-6 sm:mb-8 px-2 sm:px-4">
        <div className="mb-4 sm:mb-6">
          <h2 className="text-2xl sm:text-2xl md:text-3xl font-bold text-gray-900 flex flex-wrap items-center gap-2">
            {displayName}
            {verificationStatus?.status === "approved" && (
              <BadgeCheck className="h-5 w-5 sm:h-6 sm:w-6 text-yellow-500 shrink-0" />
            )}
          </h2>

          {/* Show email only to friends */}
          {hasAccess && user?.email && (
            <div className="flex flex-wrap gap-3 sm:gap-4 mt-2 mb-3 sm:mb-4 text-gray-600 text-sm">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0" />
                <Link href={`mailto:${user.email}`} className="text-sm truncate hover:underline cursor-pointer">{user.email}</Link>
              </div>
            </div>
          )}

          <div className="flex gap-2 flex-wrap items-center mt-3 sm:mt-4">
                {user?.userType === "candidate" && <AvailabilityBadge status={user.availabilityStatus} className="text-sm" />}
                {displayRole && (
                <Badge className="bg-yellow-300 border-yellow-200 px-3 sm:px-4 h-9 rounded-md text-xs sm:text-sm">
                  {displayRole}
                </Badge>
              )}
              {hasAccess && (
                <ResumeDownloadButton userId={userId} enabled={!!currentUser} />
              )}
              {!hasAccess && verificationStatus?.status === "approved" && (
                <Badge className="bg-yellow-50 text-yellow-800 border-yellow-300 px-2 sm:px-3 py-1 rounded-full flex items-center gap-1 text-xs sm:text-sm">
                  <BadgeCheck className="h-3 w-3 sm:h-4 sm:w-4 shrink-0" />
                  {t("verified")}
                </Badge>
              )}
          </div>
        </div>
        {/* Action Buttons - Hide on own profile (Share stays for everyone) */}
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
        {!isOwnProfile && (
          <>
            <StartChatButton
              userId={userId}
              userName={displayName}
              className="flex items-center justify-center gap-2 flex-1 sm:flex-none text-sm"
            />
            <Button
              variant="outline"
              onClick={handleFollowToggle}
              disabled={isFollowMutating}
              className={`flex items-center justify-center gap-2 flex-1 sm:flex-none text-sm ${
                isFollowing ? "bg-green-50 border-green-500 text-green-700" : ""
              }`}
            >
              {isFollowMutating ? (
                <>{isFollowing ? t("unfollowing") : t("following")}</>
              ) : (
                <>
                  {isFollowing ? (
                    <>
                      <UserMinus className="h-4 w-4" />
                      {t("unfollow")}
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      {t("follow")}
                    </>
                  )}
                </>
              )}
            </Button>
          </>
        )}
          <ShareButton
            path={`/candidates/${userId}`}
            title={displayName}
            className="flex items-center justify-center gap-2 flex-1 sm:flex-none text-sm"
          />
        </div>
      </div>

      {/* Profile Information Section - Conditional Rendering */}
      <div>
        {isGuest ? (
          // Visitors only see the mini profile (client decision 2026-12-20)
          <div className="p-4 sm:p-6 border rounded-lg sm:rounded-2xl shadow">
            <MiniProfileFacts candidate={user} />
            <GuestLockNotice kind="candidate" />
          </div>
        ) : hasAccess ? (
          // Full profile
          <div className="p-4 sm:p-6 border rounded-lg sm:rounded-2xl shadow">
            {/* Profile Information Section */}
            <div className="bg-white rounded-lg border shadow border-gray-200 p-4 sm:p-6 mb-4 sm:mb-6">
              <div className="flex items-center justify-between mb-4 sm:mb-6">
                <h2 className="text-lg sm:text-xl font-semibold text-gray-900">
                  {t("profileInformation")}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 sm:gap-x-8 gap-y-4 sm:gap-y-6">
                {/* Personal Information Fields */}
                {user?.profile?.position && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("position")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {label("position", user.profile.position)}
                    </p>
                  </div>
                )}

                {/* Country stands under Nationality (client) */}
                {(user?.profile?.nationality || user?.profile?.country) && (
                  <div className="space-y-4">
                    {user?.profile?.nationality && (
                      <div>
                        <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                          {t("nationality")}
                        </label>
                        <p className="text-gray-900 font-medium text-sm sm:text-base">
                          {label("country", user.profile.nationality)}
                        </p>
                      </div>
                    )}
                    {user?.profile?.country && (
                      <div>
                        <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                          {t("country")}
                        </label>
                        <p className="text-gray-900 font-medium text-sm sm:text-base">
                          {label("country", user.profile.country)}
                        </p>
                      </div>
                    )}
                  </div>
                )}
                {user?.profile?.gender && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("gender")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {label("gender", user.profile.gender)}
                    </p>
                  </div>
                )}

                {user?.profile?.height && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("height")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.height.size} {label("unit", user.profile.height.unit)}
                    </p>
                  </div>
                )}

                {user?.profile?.weight && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("weight")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.weight.size} {label("unit", user.profile.weight.unit)}
                    </p>
                  </div>
                )}

                {user?.profile?.currentClub && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("currentClub")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.currentClub}
                    </p>
                  </div>
                )}

                {candidateHasField(user?.role, "availability") && user?.profile?.availability && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("availableFrom")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.availability}
                    </p>
                  </div>
                )}

                {user?.profile?.foot && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("foot")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {label("foot", user.profile.foot)}
                    </p>
                  </div>
                )}

                {candidateHasField(user?.role, "league") && user?.profile?.league && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("league")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.league}
                    </p>
                  </div>
                )}

                {candidateHasField(user?.role, "level") && user?.profile?.level && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("level")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {label("division", user.profile.level)}
                    </p>
                  </div>
                )}

                {candidateHasField(user?.role, "category") && user?.profile?.category && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("category")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {label("category", user.profile.category)}
                    </p>
                  </div>
                )}

                {user?.profile?.agent && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("agent")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.agent}
                    </p>
                  </div>
                )}

                {user?.profile?.socialMedia && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("socialMedia")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.socialMedia}
                    </p>
                  </div>
                )}

                {candidateHasField(user?.role, "schoolName") && user?.profile?.schoolName && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("schoolName")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.schoolName}
                    </p>
                  </div>
                )}

                {candidateHasField(user?.role, "collegeOrUniversity") && user?.profile?.collegeOrUniversity && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("collegeUniversity")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.collegeOrUniversity}
                    </p>
                  </div>
                )}

                {candidateHasField(user?.role, "diploma") && user?.profile?.diploma && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("diploma")}
                    </label>
                    <p className="text-gray-900 font-medium text-sm sm:text-base">
                      {user.profile.diploma}
                    </p>
                  </div>
                )}


                {user?.profileQuality && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("profileQuality")}
                    </label>
                    <QualityStars quality={user.profileQuality} />
                  </div>
                )}

                {user?.profile?.highlightsLink && (
                  <div>
                    <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                      {t("highlightsLink")}
                    </label>
                    <a
                      href={user.profile.highlightsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 font-medium text-sm sm:text-base hover:underline break-all"
                    >
                      {user.profile.highlightsLink}
                    </a>
                  </div>
                )}

                {/* Followers Count */}
                <div>
                  <label className="text-xs sm:text-sm text-gray-500 mb-1 block">
                    {t("followers")}
                  </label>
                  <p className="text-gray-900 font-medium text-sm sm:text-base">
                    {followerCount}
                  </p>
                </div>
              </div>
            </div>

            {/* Interview assessment (client's overall section) */}
            {isOnFieldStaffCandidate && (
              <InterviewAssessmentCard
                data={assessment}
                isLoading={isLoadingAssessment}
                candidateUserId={userId}
                videos={user?.profile?.videos || []}
              />
            )}

            {/* Additional Sections */}
            {isOwnProfile && <AnalyticsSection />}
            <ExperienceSection
              userId={user?._id || ""}
              readOnly={!isOwnProfile}
              candidateRole={user?.role}
            />
            <CertificateSection
              userId={user?._id || ""}
              readOnly={!isOwnProfile}
            />
            <EducationSection
              userId={user?._id || ""}
              readOnly={!isOwnProfile}
              candidateRole={user?.role}
            />
            <VideoSection
              videos={user?.profile?.videos || []}
              userId={user?._id || ""}
              readOnly={!isOwnProfile}
            />
          </div>
        ) : (
          // Mini profile only, until the candidate accepts the access request (client decision 2026-12-20)
          <div className="p-4 sm:p-6 border rounded-lg sm:rounded-2xl shadow">
            <MiniProfileFacts candidate={user} />
            {/* The first minute only; the server sends no preview of candidates under 18 */}
            {!!user?.profile?.videos?.length && (
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900">{t("previewTitle")}</h3>
                <p className="mb-2 text-sm text-gray-600">{t("previewText")}</p>
                <VideoSection videos={user.profile.videos} userId={user._id} readOnly />
              </div>
            )}
            <AccessLockedNotice
              name={displayName}
              status={friendshipData?.data?.status ?? "not_friends"}
              onRequestAccess={handleRequestAccess}
              isSending={isSendingRequest}
            />
          </div>
        )}
      </div>
    </div>
  );
}
