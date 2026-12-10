/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Bookmark, Clock, MapPin } from "lucide-react";
import { PremiumBadge } from "@/features/premiumJobs/PremiumBadge";
import { TJob } from "@/types/job";
import Image from "next/image";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback } from "../ui/avatar";
import Link from "next/link";
import user1 from "@/assets/candidates/user1.png";
import user2 from "@/assets/candidates/user2.png";
import user3 from "@/assets/candidates/user3.png";
import user4 from "@/assets/candidates/user4.png";
import userPlaceholder from "@/assets/user-placeholder.png";
import { useFormats } from "@/i18n/format";
import { useOptionLabel } from "@/i18n/options";
import { jobShowsContractType } from "@/utils/jobTags";
import { useTranslations } from "next-intl";
import { useAuthCheck } from "@/hooks/useAuthCheck";
import { LoginRequiredModal } from "../modals/LoginRequiredModal";
import {
  useSaveJobMutation,
  useUnsaveJobMutation,
} from "@/redux/features/savedJobs/savedJobsApi";
import { useApplyJobMutation } from "@/redux/features/jobApplication/jobApplicationApi";
import { addAppliedJob } from "@/redux/features/jobApplication/jobApplicationSlice";
import { useAppDispatch } from "@/redux/hooks";
import UploadResumeModal from "@/components/modals/UploadResumeModal";
import { toast } from "sonner";
import { useState } from "react";
import { Spinner } from "../ui/spinner";

type HomeJobCardProps = {
  job: TJob;
  staffLabel?: string;
  index: number
};

export function HomeJobCard({ job }: HomeJobCardProps) {
  const t = useTranslations("cards.job");
  const label = useOptionLabel();
  const f = useFormats();
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [localIsSaved, setLocalIsSaved] = useState<boolean | null>(null);
  const [localIsApplied, setLocalIsApplied] = useState<boolean | null>(null);
  const [imgError, setImgError] = useState(false);
  const { checkAuth, showLoginModal, handleLogin, handleCloseModal } =
    useAuthCheck();

  const [saveJob, { isLoading: isSavingLoading }] = useSaveJobMutation();
  const [unsaveJob, { isLoading: isUnsavingLoading }] = useUnsaveJobMutation();
  const [applyJob, { isLoading: isApplyingLoading }] = useApplyJobMutation();

  const dispatch = useAppDispatch();

  // Use local state if available, otherwise use API data
  const isApplied = localIsApplied ?? job.isApplied ?? false;
  const isSaved = localIsSaved ?? job.isSaved ?? false;

  const jobData = {
    id: job._id,
    creatorId: job.creator?.creatorId?._id,
    company:
      `${job.creator?.creatorId?.firstName || ""} ${job.creator?.creatorId?.lastName || ""}`.trim() ||
      t("notAvailable"),
    location: job.location || "",
    image: job.creator?.creatorId?.profileImage,
    applicantCount: job.applicationCount ?? 0,
    postedTime: f.ago(job.createdAt),
    applicantImages: [user1, user2, user3, user4],
    position: job.position,
    contractType: job.contractType,
  };

  const handleBookmarkClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (
      !checkAuth(async () => {
        await handleBookmarkLogic();
      })
    ) {
      return;
    }
  };

  const handleBookmarkLogic = async () => {
    const previousState = isSaved;
    const willBeSaved = !isSaved;

    try {
      setLocalIsSaved(willBeSaved);

      const result = isSaved
        ? await unsaveJob(jobData.id).unwrap()
        : await saveJob(jobData.id).unwrap();
      if (result.success) {
        toast.success(
          willBeSaved ? t("saved") : t("unsaved"),
        );
      }
    } catch (error: any) {
      setLocalIsSaved(previousState);
      toast.error(
        error.data?.message || t("saveFailed"),
      );
      console.error("Failed to save job:", error);
    }
  };

  const handleShortlistClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (
      !checkAuth(async () => {
        await handleShortlistLogic();
      })
    ) {
      return;
    }
  };

  const handleShortlistLogic = async () => {
    const previousState = isSaved;
    const willBeSaved = !isSaved;

    try {
      setLocalIsSaved(willBeSaved);

      const result = isSaved
        ? await unsaveJob(jobData.id).unwrap()
        : await saveJob(jobData.id).unwrap();
      if (result.success) {
        toast.success(
          willBeSaved ? t("shortlistedToast") : t("removedFromShortlist"),
        );
      }
    } catch (error: any) {
      setLocalIsSaved(previousState);
      toast.error(
        error.data?.message || t("updateFailed"),
      );
      console.error("Failed to update job:", error);
    }
  };

  const handleApplyClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (
      !checkAuth(() => {
        setShowResumeModal(true);
      })
    ) {
      return;
    }
  };

  const handleResumeSubmitSuccess = async (resumeUrl: string) => {
    try {
      const result = await applyJob({ jobId: jobData.id, resumeUrl }).unwrap();
      dispatch(addAppliedJob(result.data));
      setLocalIsApplied(true);
      toast.success(t("applySuccess"));
    } catch (error: any) {
      const errorMessage =
        error.data?.message || t("applyFailed");
      toast.error(errorMessage);
      console.error("Failed to apply:", error);
    }
  };


  return (
    <div className="bg-linear-to-br from-white to-[#FDF9E3] rounded-xl p-4 shadow-sm border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow duration-200">
      <div>
        <div className="flex items-center gap-3 mb-4 border-b border-gray-200 pb-4">
          <Link
            href={`/jobs/${jobData.id}`}
            className="w-12 h-12 rounded-xl flex items-center justify-center border border-gray-200 bg-white shrink-0"
          >
            {jobData.image ? (
              <div className="w-12 h-12 rounded-xl overflow-hidden">
                <Image
                  src={
                    imgError
                      ? userPlaceholder
                      : `${process.env.NEXT_PUBLIC_BASE_URL}${jobData.image}`
                  }
                  alt={jobData.company}
                  width={48}
                  height={48}
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              </div>
            ) : (
              <Avatar className="w-12 h-12 rounded-xl">
                <AvatarFallback className="rounded-xl text-sm font-medium">
                  {job.creator?.creatorId?.firstName?.charAt(0) || "J"}
                  {job.creator?.creatorId?.lastName?.charAt(0) || "S"}
                </AvatarFallback>
              </Avatar>
            )}
          </Link>
          <div className="flex-1 min-w-0">
            <Link href={`/jobs/${jobData.id}`}>
              <h3 className="font-semibold text-gray-900 xl:text-lg cursor-pointer truncate hover:text-[#504A20] transition-colors">
                {jobData.company}
              </h3>
            </Link>
            {job.isPremium && <PremiumBadge className="mt-1" />}
            <div className="flex items-center gap-1 text-gray-500 text-sm mt-1">
              <MapPin className="w-4 h-4 shrink-0" />
              <span className="truncate">{jobData.location}</span>
            </div>
          </div>
          <div
            onClick={handleBookmarkClick}
            className="cursor-pointer hover:scale-110 transition-transform duration-200 shrink-0"
          >
            <Bookmark
              className={`w-7 h-7 hover:stroke-yellow-400 transition-colors ${isSaved
                ? "fill-yellow-400 stroke-yellow-400"
                : "hover:fill-yellow-400"
                }`}
            />
          </div>
        </div>

        {/* Position and contract tags */}
        <Link
          href={`/jobs/${jobData.id}`}
          className="cursor-pointer block"
          title={t("viewDetails")}
        >
          <div className="flex flex-col gap-2 mb-4">
            <div>
              <span className="inline-flex items-center rounded-full bg-yellow-300 px-3 py-1 text-xs font-semibold text-gray-900">
                {label("position", jobData.position)}
              </span>

            </div>


            <div>     {jobShowsContractType(job.jobCategory) && <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
              {jobData.contractType === "FullTime"
                ? t("fullTime")
                : jobData.contractType === "PartTime"
                  ? t("partTime")
                  : jobData.contractType === "Contract"
                    ? t("contract")
                    : t("notSpecified")}
            </span>}
              {job.jobCategory && (
                <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                  {label("role", job.jobCategory)}
                </span>
              )}

            </div>
          </div>

          {/* Applicant avatars */}
          <div className="flex items-center gap-2 mb-4">
            <div className="flex -space-x-4">
              {jobData.applicantImages.map((image, index: number) => (
                <div key={index} className="relative">
                  <Image
                    src={image || "/placeholder.svg"}
                    alt={t("applicantAlt", { number: index + 1 })}
                    className="w-8 h-8 rounded-full border-2 border-white object-cover"
                  />
                </div>
              ))}
              <div className="relative w-8 h-8 rounded-full bg-yellow-300 flex items-center justify-center text-gray-900 text-sm font-semibold">
                +
              </div>
            </div>
          </div>

          {/* Bottom section with applicant count and time */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex flex-col gap-1">
              <span className="text-gray-600 text-sm font-medium">
                {t("applicants", { count: jobData.applicantCount })}
              </span>
              <div className="flex items-center gap-1 text-gray-400 text-xs">
                <Clock className="w-3 h-3" />
                <span>{jobData.postedTime}</span>
              </div>
            </div>
          </div>
        </Link>
      </div>

      {/* Action buttons */}
      <div className="border-t border-gray-200 pt-4 flex gap-4 items-center">
        <Button
          variant="outline"
          className={`flex-1 hover:scale-105 transition-transform duration-200 ${isSaved ? "bg-green-50 border-green-500 text-green-700" : ""
            }`}
          onClick={handleShortlistClick}
          disabled={isSavingLoading || isUnsavingLoading}
        >
          {isSavingLoading || isUnsavingLoading ? (
            <>
              <Spinner />
              {isSavingLoading ? t("adding") : t("removing")}
            </>
          ) : (
            <>
              <Bookmark
                className={`w-5 h-5 ${isSaved ? "fill-current" : ""}`}
              />
              {isSaved ? t("shortlisted") : t("shortlist")}
            </>
          )}
        </Button>
        <Button
          className={`flex-1 hover:scale-105 transition-transform duration-200 ${isApplied ? "bg-green-500 text-white" : ""
            }`}
          disabled={isApplied || isApplyingLoading}
          onClick={handleApplyClick}
        >
          {isApplyingLoading ? (
            <>
              <Spinner />
              {t("applying")}
            </>
          ) : (
            <>{isApplied ? t("applied") : t("apply")}</>
          )}
        </Button>
      </div>

      <UploadResumeModal
        isOpen={showResumeModal}
        onClose={() => setShowResumeModal(false)}
        jobId={jobData.id}
        onSubmitSuccess={handleResumeSubmitSuccess}
      />

      {/* Login Required Modal */}
      <LoginRequiredModal
        isOpen={showLoginModal}
        onClose={handleCloseModal}
        onLogin={handleLogin}
        message={t("loginMessage")}
      />
    </div>
  );
}
