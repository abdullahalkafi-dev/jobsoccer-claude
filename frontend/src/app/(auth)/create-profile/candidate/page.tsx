"use client";

import React, { useState, useMemo } from "react";
import { PersonalInfoForm } from "@/components/forms/PersonalInfoForm";
import { toast } from "sonner";
import { takeReturnPath } from "@/lib/authCookie";
import { useTranslations } from "next-intl";
import {
  type TPersonalInfo,
  type TProfessionalPlayerProfessionalInfo,
  type TAmateurPlayerProfessionalInfo,
  type THighSchoolPlayerProfessionalInfo,
  type TCollegeOrUniversityPlayerProfessionalInfo,
  type TOfficeStaffProfessionalInfo,
  type TFieldStaffProfessionalInfo,
  CandidateRole,
} from "@/types/profile";
import { AmateurPlayerProfessionalInfoForm } from "@/components/forms/AmateurPlayerProfessionalInfoForm";
import { ProfessionalPlayerProfessionalInfoForm } from "@/components/forms/ProfessionalPlayerProfessionalInfoForm";
import { HighSchoolPlayerProfessionalInfoForm } from "@/components/forms/HighSchoolPlayerProfessionalInfoForm";
import { CollegeOrUniversityPlayerProfessionalInfoForm } from "@/components/forms/CollegeOrUniversityPlayerProfessionalInfoForm";
import { FieldStaffProfessionalInfoForm } from "@/components/forms/FieldStaffProfessionalInfoForm";
import { OfficeStaffProfessionalInfoForm } from "@/components/forms/OfficeStaffProfessionalInfoForm";
import { useAppSelector } from "@/redux/hooks";
import { Spinner } from "@/components/ui/spinner";
import { useCreateUserProfileMutation } from "@/redux/features/user/userApi";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IoMdArrowBack } from "react-icons/io";
import { removeEmptyFields } from "@/lib/utils";
import { VideoUploadStep } from "@/features/video/VideoUploadStep";

type ProfessionalInfo =
  | TAmateurPlayerProfessionalInfo
  | TProfessionalPlayerProfessionalInfo
  | THighSchoolPlayerProfessionalInfo
  | TCollegeOrUniversityPlayerProfessionalInfo
  | TOfficeStaffProfessionalInfo
  | TFieldStaffProfessionalInfo;

interface FormData {
  personalInfo?: TPersonalInfo;
  professionalInfo?: ProfessionalInfo;
}

/** Multipart body for POST /profile: the details as JSON plus the profile photo. */
const buildProfileForm = (data: FormData): globalThis.FormData => {
  const combined = { ...(data.personalInfo ?? {}), ...(data.professionalInfo ?? {}) };
  const imageFile = combined.image instanceof File ? combined.image : null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { image, ...withoutImage } = combined;

  const form = new globalThis.FormData();
  form.append("data", JSON.stringify(removeEmptyFields(withoutImage) ?? {}));
  if (imageFile) form.append("image", imageFile);
  return form;
};

export default function CandidateProfilePage() {
  const t = useTranslations("auth");
  const user = useAppSelector((state) => state.auth.user);
  // The step reached on this visit (null until the user moves). Until then the saved login decides: a candidate
  // who already saved the profile but left before uploading videos continues at the video step. The login is
  // restored after the first render, so it must not be read only once as the initial state.
  const [chosenStep, setCurrentStep] = useState<number | null>(null);
  const currentStep = chosenStep ?? (user?.profileId ? 3 : 1);
  const [formData, setFormData] = useState<FormData>({});

  const [createUserProfile] = useCreateUserProfileMutation();
  const router = useRouter();

  const userRole = user?.role as CandidateRole;

  const steps = useMemo(
    () => [
      {
        id: 1,
        label: t("profile.step", { n: 1 }),
        completed: currentStep > 1,
        active: currentStep === 1,
      },
      {
        id: 2,
        label: t("profile.step", { n: 2 }),
        completed: currentStep > 2,
        active: currentStep === 2,
      },
      {
        id: 3,
        label: t("profile.step", { n: 3 }),
        completed: currentStep > 3,
        active: currentStep === 3,
      },
    ],
    [currentStep, t],
  );

  if (!userRole) {
    return (
      <div className="grid h-screen w-full place-items-center">
        <Spinner className="size-8 text-yellow-500" />
      </div>
    );
  }

  const handlePersonalInfoNext = (data: TPersonalInfo) => {
    setFormData((prev) => ({ ...prev, personalInfo: data }));
    setCurrentStep(2);
  };

  /** Step 2 saves the profile (photo + details). Videos come next, one at a time. */
  const handleProfessionalInfoNext = async (data: ProfessionalInfo) => {
    setFormData((prev) => ({ ...prev, professionalInfo: data }));
    try {
      const response = await createUserProfile(buildProfileForm({ ...formData, professionalInfo: data }));
      if ("error" in response) {
        const data = (response.error as { data?: { message?: string; errorSources?: { message?: string }[] } })?.data;
        const detail = data?.errorSources?.[0]?.message ?? data?.message;
        toast.error(detail ?? t("profile.saveFailed"));
        return;
      }
      setCurrentStep(3);
    } catch (error) {
      toast.error(t("profile.saveError"));
      console.error("Profile creation error:", error);
    }
  };

  const handlePrevStep = () => {
    setCurrentStep(Math.max(1, currentStep - 1));
  };

  const renderProfessionalForm = () => {
    const baseProps = {
      onNext: handleProfessionalInfoNext,
      onPrev: handlePrevStep,
      steps,
    } as const;

    switch (userRole) {
      // Professional Player
      case CandidateRole.PROFESSIONAL_PLAYER:
      case CandidateRole.SEMI_PROFESSIONAL_PLAYER: // same fields as a professional player
        return (
          <ProfessionalPlayerProfessionalInfoForm
            {...baseProps}
            initialData={
              formData.professionalInfo as
                | TProfessionalPlayerProfessionalInfo
                | undefined
            }
          />
        );

      // Amateur Player
      case CandidateRole.AMATEUR_PLAYER:
        return (
          <AmateurPlayerProfessionalInfoForm
            {...baseProps}
            initialData={
              formData.professionalInfo as
                | TAmateurPlayerProfessionalInfo
                | undefined
            }
          />
        );

      // High School Player
      case CandidateRole.HIGH_SCHOOL:
        return (
          <HighSchoolPlayerProfessionalInfoForm
            {...baseProps}
            initialData={
              formData.professionalInfo as
                | THighSchoolPlayerProfessionalInfo
                | undefined
            }
          />
        );

      // College/University Player
      case CandidateRole.COLLEGE_UNIVERSITY:
        return (
          <CollegeOrUniversityPlayerProfessionalInfoForm
            {...baseProps}
            initialData={
              formData.professionalInfo as
                | TCollegeOrUniversityPlayerProfessionalInfo
                | undefined
            }
          />
        );

      // On Field Staff
      case CandidateRole.ON_FIELD_STAFF:
        return (
          <FieldStaffProfessionalInfoForm
            {...baseProps}
            initialData={
              formData.professionalInfo as
                | TFieldStaffProfessionalInfo
                | undefined
            }
          />
        );

      // Office Staff
      case CandidateRole.OFFICE_STAFF:
        return (
          <OfficeStaffProfessionalInfoForm
            {...baseProps}
            initialData={
              formData.professionalInfo as
                | TOfficeStaffProfessionalInfo
                | undefined
            }
          />
        );

      default:
        return null;
    }
  };

  return (
    <div>
      <Link
        href="/"
        className="absolute top-6 left-6 flex items-center gap-2 px-4 py-2 rounded-md bg-black hover:bg-gray-800 text-white hover:text-white shadow-md hover:shadow-lg transition-all duration-300 z-10 group font-medium"
      >
        <IoMdArrowBack className="h-5 w-5 group-hover:-translate-x-1 transition-transform duration-300" />
        <span className="text-sm">{t("home")}</span>
      </Link>

      {currentStep === 1 && (
        <PersonalInfoForm
          onNext={handlePersonalInfoNext}
          initialData={formData.personalInfo}
          steps={steps}
        />
      )}
      {currentStep === 2 && renderProfessionalForm()}
      {currentStep === 3 && (
        <VideoUploadStep
          steps={steps}
          onFinish={() => {
            toast.success(t("profile.completed"));
            router.push(takeReturnPath() ?? "/");
          }}
        />
      )}
    </div>
  );
}
