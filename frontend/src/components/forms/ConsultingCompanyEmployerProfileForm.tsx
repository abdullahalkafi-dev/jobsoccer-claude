/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState } from "react";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";
import { useForm } from "react-hook-form";
import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormLayout } from "@/components/form/FormLayout";
import { FormSection } from "@/components/form/FormSection";
import { FormField } from "@/components/form/fields/FormField";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { SocialMediaInput } from "@/components/shared/SocialMediaInput";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getConsultingCompanyEmployerProfileSchema } from "@/schemas/profileValidation";
import { TConsultingCompanyEmployerProfile } from "@/types/profile";
import { countryList } from "@/constants/selectOptions";
import { z } from "zod";

type ConsultingCompanyEmployerProfileFormData = z.input<
  ReturnType<typeof getConsultingCompanyEmployerProfileSchema>
>;

interface IConsultingCompanyEmployerProfileFormProps {
  onNext: (data: TConsultingCompanyEmployerProfile) => void;
  onPrev?: () => void;
  initialData?: Partial<ConsultingCompanyEmployerProfileFormData>;
  isLoading?: boolean;
}

export function ConsultingCompanyEmployerProfileForm({
  onNext,
  onPrev,
  initialData,
  isLoading,
}: IConsultingCompanyEmployerProfileFormProps) {
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const t = useTranslations("forms");
  const tv = useTranslations("validation");
  const label = useOptionLabel();
  const schema = useMemo(() => getConsultingCompanyEmployerProfileSchema(tv), [tv]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ConsultingCompanyEmployerProfileFormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: initialData,
  });

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setValue("logo", file, { shouldValidate: true });
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const onSubmit = (data: ConsultingCompanyEmployerProfileFormData) => {
    onNext(data as any);
  };

  return (
    <FormLayout
      onNext={handleSubmit(onSubmit)}
      onPrev={onPrev}
      showPrev={false}
      nextLabel={t("button.complete")}
      isLoading={isLoading}
    >
      <form className="space-y-8">
        <FormSection title={t("section.companyInformation")}>
          <div className="space-y-6">
            {/* Logo Upload */}
            <div className="flex flex-col items-center space-y-4">
              <div className="w-32 h-32 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden border-2 border-gray-200">
                {logoPreview ? (
                  <Image
                    src={logoPreview}
                    alt={t("alt.logoPreview")}
                    width={128}
                    height={128}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-gray-400 text-sm">{t("logo.upload")}</span>
                )}
              </div>
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="hidden"
                />
                <span className="text-sm hover:underline">
                  {t("logo.uploadHint")}
                </span>
              </label>
              {errors.logo && (
                <p className="text-sm text-red-500">{errors.logo.message}</p>
              )}
            </div>

            {/* Club Name */}
            <FormField label={t("label.companyName")} error={errors.clubName?.message}>
              <Input
                {...register("clubName")}
                placeholder={t("placeholder.nameOfCompany")}
                className="bg-gray-50 border-0"
              />
            </FormField>

            {/* Country and Location */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField label={t("label.country")} error={errors.country?.message}>
                <Select
                  onValueChange={(value) =>
                    setValue("country", value, { shouldValidate: true })
                  }
                  defaultValue={initialData?.country}
                >
                  <SelectTrigger className="bg-gray-50 border-0 w-full">
                    <SelectValue placeholder={t("placeholder.selectCountry")} />
                  </SelectTrigger>
                  <SelectContent>
                    {countryList.map((country) => (
                      <SelectItem key={country} value={country}>
                        {label("country", country)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={t("label.location")} error={errors.location?.message}>
                <Input
                  {...register("location")}
                  placeholder={t("placeholder.writeYourLocation")}
                  className="bg-gray-50 border-0"
                />
              </FormField>
            </div>

            {/* Address and Founded */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField label={t("label.address")} error={errors.address?.message}>
                <Input
                  {...register("address")}
                  placeholder={t("placeholder.writeYourAddress")}
                  className="bg-gray-50 border-0"
                />
              </FormField>

              <FormField label={t("label.founded")} error={errors.founded?.message}>
                <DatePicker
                  value={watch("founded")}
                  onChange={(v) => setValue("founded", v, { shouldValidate: true })}
                  aria-invalid={!!errors.founded}
                  className="bg-gray-50 border-0 hover:bg-gray-50"
                />
              </FormField>
            </div>

            {/* Website and Social Media */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField label={t("label.website")} error={errors.website?.message}>
                <Input
                  {...register("website")}
                  placeholder={t("placeholder.websiteUrl")}
                  className="bg-gray-50 border-0"
                />
              </FormField>

              <FormField label={t("label.socialMediaOptional")} error={errors.socialMedia?.message}>
                <SocialMediaInput
                  register={register("socialMedia")}
                  value={watch("socialMedia") || ""}
                />
              </FormField>
            </div>

            {/* Phone Number and Company Contact */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                label={t("label.phoneNumber")}
                error={errors.phoneNumber?.message}
              >
                <PhoneInput
                  value={watch("phoneNumber") ?? ""}
                  onChange={(v) => setValue("phoneNumber", v, { shouldValidate: !!errors.phoneNumber })}
                  placeholder={t("placeholder.0000000000")}
                />
              </FormField>

              <FormField
                label={t("label.companyContactNameAndPosition")}
                error={errors.clubContact?.message}
              >
                <Input
                  {...register("clubContact")}
                  placeholder={t("placeholder.exJohnDoeManagingDirector")}
                  className="bg-gray-50 border-0"
                />
              </FormField>
            </div>

            {/* Short paragraph describing the company */}
            <FormField
              label={t("label.shortParagraphDescribingTheCompany")}
              error={errors.clubDescription?.message}
            >
              <Textarea
                {...register("clubDescription")}
                placeholder={t("placeholder.writeAShortDescriptionAboutTheCompany")}
                className="bg-gray-50 border-0 min-h-[100px]"
              />
            </FormField>
          </div>
        </FormSection>
      </form>
    </FormLayout>
  );
}
