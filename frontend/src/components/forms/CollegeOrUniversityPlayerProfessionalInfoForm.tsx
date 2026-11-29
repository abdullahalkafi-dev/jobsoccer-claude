"use client";

import React from "react";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormLayout } from "@/components/form/FormLayout";
import { FormSection } from "@/components/form/FormSection";
import { FormField } from "@/components/form/fields/FormField";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCollegeOrUniversityPlayerProfessionalInfoSchema } from "@/schemas/profileValidation";
import { TCollegeOrUniversityPlayerProfessionalInfo } from "@/types/profile";
import {
  countryList,
  footOptions,
  genderOptions,
  heightUnitOptions,
  playerPositionOptions,
  weightUnitOptions,
  schoolPlayerCategoryOptions,
} from "@/constants/selectOptions";

interface ICollegeOrUniversityPlayerProfessionalInfoFormProps {
  onNext: (data: TCollegeOrUniversityPlayerProfessionalInfo) => void;
  onPrev: () => void;
  initialData?: Partial<TCollegeOrUniversityPlayerProfessionalInfo>;
  steps?: Array<{
    id: number;
    label: string;
    completed?: boolean;
    active?: boolean;
  }>;
}

export function CollegeOrUniversityPlayerProfessionalInfoForm({
  onNext,
  onPrev,
  initialData,
  steps,
}: ICollegeOrUniversityPlayerProfessionalInfoFormProps) {
  const t = useTranslations("forms");
  const tv = useTranslations("validation");
  const label = useOptionLabel();
  const schema = useMemo(() => getCollegeOrUniversityPlayerProfessionalInfoSchema(tv), [tv]);

  const {
    register,
    handleSubmit,
    setValue: rawSetValue,
    formState: { errors, isValid },
  } = useForm<TCollegeOrUniversityPlayerProfessionalInfo>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...(initialData ?? {}),
      height: {
        size: initialData?.height?.size,
        unit: initialData?.height?.unit ?? "ft",
      },
      weight: {
        size: initialData?.weight?.size,
        unit: initialData?.weight?.unit ?? "kg",
      },
    },
    mode: "onChange",
  });

  // Re-check the form after a dropdown/photo changes, so "Next" enables as soon as everything is filled.
  const setValue: typeof rawSetValue = (name, value, options) =>
    rawSetValue(name, value, { shouldValidate: true, shouldDirty: true, ...options });

  const onSubmit = (data: TCollegeOrUniversityPlayerProfessionalInfo) => {
    onNext(data);
  };

  return (
    <FormLayout
      steps={steps}
      onNext={handleSubmit(onSubmit)}
      onPrev={onPrev}
      showPrev={true}
      isNextDisabled={!isValid}
    >
      <form className="space-y-8">
        <FormSection title={t("section.professionalInformation")}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Gender */}
            <FormField label={t("label.gender")} error={errors.gender?.message}>
              <Select
                defaultValue={initialData?.gender as string | undefined}
                onValueChange={(value) =>
                  setValue(
                    "gender" as const,
                    value as TCollegeOrUniversityPlayerProfessionalInfo["gender"],
                    {
                      shouldValidate: true,
                      shouldDirty: true,
                    }
                  )
                }
              >
                <SelectTrigger className="bg-gray-50 border-0 w-full">
                  <SelectValue placeholder={t("placeholder.selectGender")} />
                </SelectTrigger>
                <SelectContent>
                  {genderOptions.map((item) => (
                    <SelectItem key={item} value={item}>
                      {label("gender", item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {/* Availability */}
            <FormField
              label={t("label.availableFromOptional")}
              error={errors.availability?.message}
            >
              <Input
                {...register("availability")}
                placeholder={t("placeholder.exImmediatelyOrJanuary2027")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            {/* Height */}
            <FormField label={t("label.height")} error={errors.height?.size?.message}>
              <div className="flex space-x-2">
                <Input
                  type="number"
                  step="any"
                  {...register("height.size" as const, { valueAsNumber: true })}
                  placeholder={t("placeholder.ex57")}
                  className="bg-gray-50 border-0"
                />
                <Select
                  defaultValue={initialData?.height?.unit || "ft"}
                  onValueChange={(value) =>
                    setValue(
                      "height.unit" as const,
                      value as TCollegeOrUniversityPlayerProfessionalInfo["height"]["unit"],
                      {
                        shouldValidate: true,
                        shouldDirty: true,
                      }
                    )
                  }
                >
                  <SelectTrigger className="w-20 bg-gray-50 border-0">
                    <SelectValue placeholder={t("placeholder.selectUnit")} />
                  </SelectTrigger>
                  <SelectContent>
                    {heightUnitOptions.map((item) => (
                      <SelectItem key={item} value={item}>
                        {label("unit", item)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FormField>

            {/* Weight */}
            <FormField label={t("label.weight")} error={errors.weight?.size?.message}>
              <div className="flex space-x-2">
                <Input
                  type="number"
                  step="any"
                  {...register("weight.size" as const, { valueAsNumber: true })}
                  placeholder={t("placeholder.ex75")}
                  className="bg-gray-50 border-0"
                />
                <Select
                  defaultValue={initialData?.weight?.unit || "kg"}
                  onValueChange={(value) =>
                    setValue(
                      "weight.unit" as const,
                      value as TCollegeOrUniversityPlayerProfessionalInfo["weight"]["unit"],
                      {
                        shouldValidate: true,
                        shouldDirty: true,
                      }
                    )
                  }
                >
                  <SelectTrigger className="w-20 bg-gray-50 border-0">
                    <SelectValue placeholder={t("placeholder.selectUnit")} />
                  </SelectTrigger>
                  <SelectContent>
                    {weightUnitOptions.map((item) => (
                      <SelectItem key={item} value={item}>
                        {label("unit", item)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FormField>

            {/* Current Club */}
            <FormField label={t("label.currentClub")} error={errors.currentClub?.message}>
              <Input
                {...register("currentClub")}
                placeholder={t("placeholder.exRealMadrid")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            {/* Foot */}
            <FormField label={t("label.foot")} error={errors.foot?.message}>
              <Select
                defaultValue={initialData?.foot as string | undefined}
                onValueChange={(value) =>
                  setValue(
                    "foot",
                    value as unknown as TCollegeOrUniversityPlayerProfessionalInfo["foot"],
                    { shouldValidate: true, shouldDirty: true }
                  )
                }
              >
                <SelectTrigger className="bg-gray-50 border-0 w-full">
                  <SelectValue placeholder={t("placeholder.selectFoot")} />
                </SelectTrigger>
                <SelectContent>
                  {footOptions.map((item) => (
                    <SelectItem key={item} value={item}>
                      {label("foot", item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {/* Country */}
            <FormField label={t("label.country")} error={errors.country?.message}>
              <Select
                defaultValue={initialData?.country as string | undefined}
                onValueChange={(value) =>
                  setValue(
                    "country",
                    value as unknown as TCollegeOrUniversityPlayerProfessionalInfo["country"],
                    { shouldValidate: true, shouldDirty: true }
                  )
                }
              >
                <SelectTrigger className="bg-gray-50 border-0 w-full">
                  <SelectValue placeholder={t("placeholder.selectCountry")} />
                </SelectTrigger>
                <SelectContent>
                  {countryList.map((item) => (
                    <SelectItem key={item} value={item}>
                      {label("country", item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {/* Position */}
            <FormField label={t("label.position")} error={errors.position?.message}>
              <Select
                defaultValue={initialData?.position as string | undefined}
                onValueChange={(value) =>
                  setValue(
                    "position",
                    value as unknown as TCollegeOrUniversityPlayerProfessionalInfo["position"],
                    { shouldValidate: true, shouldDirty: true }
                  )
                }
              >
                <SelectTrigger className="bg-gray-50 border-0 w-full">
                  <SelectValue placeholder={t("placeholder.selectPosition")} />
                </SelectTrigger>
                <SelectContent>
                  {playerPositionOptions.map((item) => (
                    <SelectItem key={item} value={item}>
                      {label("position", item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {/* League */}
            <FormField label={t("label.league")} error={errors.league?.message}>
              <Input
                {...register("league")}
                placeholder={t("placeholder.exPremierLeague")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            {/* Agent */}
            <FormField
              label={t("label.agentIfApplicable")}
              error={errors.agent?.message}
            >
              <Input
                {...register("agent")}
                placeholder={t("placeholder.exSumanBarman")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            {/* Category */}
            <FormField
              label={t("label.categoryIfApplicable")}
              error={errors.category?.message}
            >
              <Select
                defaultValue={initialData?.category as string | undefined}
                onValueChange={(value) => setValue("category", value, { shouldValidate: true, shouldDirty: true })}
              >
                <SelectTrigger className="bg-gray-50 border-0 w-full">
                  <SelectValue placeholder={t("placeholder.selectCategory")} />
                </SelectTrigger>
                <SelectContent>
                  {schoolPlayerCategoryOptions.map((item) => (
                    <SelectItem key={item} value={item}>
                      {label("category", item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {/* school name */}
            <FormField label={t("label.schoolName")} error={errors.schoolName?.message}>
              <Input
                {...register("schoolName")}
                placeholder={t("placeholder.writeYourSchoolName")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            {/* College or University Name */}
            <FormField
              label={t("label.collegeOrUniversity")}
              error={errors.collegeOrUniversity?.message}
            >
              <Input
                {...register("collegeOrUniversity")}
                placeholder={t("placeholder.writeYourCollegeOrUniversityName")}
                className="bg-gray-50 border-0"
              />
            </FormField>
            <FormField label={t("label.diploma")} error={errors.diploma?.message}>
              <Input
                {...register("diploma")}
                placeholder={t("placeholder.writeYourDiploma")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            <FormField
              label={t("label.satActIfApplicable")}
              error={errors.satOrAct?.message}
            >
              <Input
                {...register("satOrAct")}
                placeholder={t("placeholder.satActScore")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            <FormField
              label={t("label.gpaIfApplicable")}
              error={errors.gpa?.message}
            >
              <Input
                {...register("gpa")}
                placeholder={t("placeholder.writeYourGpa")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            {/* Social Media */}
            <FormField
              label={t("label.socialMediaOptional")}
              error={errors.socialMedia?.message}
            >
              <Input
                {...register("socialMedia")}
                placeholder={t("placeholder.httpsWwwExampleCom")}
                className="bg-gray-50 border-0"
              />
            </FormField>
          </div>
        </FormSection>
      </form>
    </FormLayout>
  );
}
