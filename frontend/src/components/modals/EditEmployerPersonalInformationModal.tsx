"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useEffect } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";
import { useUpdateProfileMutation } from "@/redux/features/user/userApi";
import { FormSection } from "@/components/form/FormSection";
import { FormField } from "@/components/form/fields/FormField";
import { countryList } from "@/constants/selectOptions";
import { SocialMediaInput } from "@/components/shared/SocialMediaInput";
import { PhoneInput } from "@/components/ui/phone-input";
import { employerHasField, employerLevelIsText, employerLevelOptions, employerNameField, usesCompanyWording, type TEmployerField } from "@/utils/employerRole";

const formSchema = z.object({
  clubName: z.string().optional(),
  highSchoolName: z.string().optional(),
  collegeOrUniversityName: z.string().optional(),
  companyName: z.string().optional(),
  fifaLicenseNumber: z.string().optional(),
  country: z.string().optional(),
  phoneNumber: z.string().optional(),
  website: z.string().optional(),
  address: z.string().optional(),
  location: z.string().optional(),
  founded: z.string().optional(),
  level: z.string().optional(),
  nationality: z.string().optional(),
  socialMedia: z.string().optional(),
  clubContact: z.string().optional(),
  clubDescription: z.string().optional(),
});

export type EmployerProfileFormData = z.infer<typeof formSchema>;

const NAME_LABELS = {
  clubName: ["employer.clubName", "employer.clubNamePh"],
  highSchoolName: ["employer.highSchoolName", "employer.highSchoolNamePh"],
  collegeOrUniversityName: ["employer.collegeName", "employer.collegeNamePh"],
  companyName: ["employer.companyName", "employer.companyNamePh"],
} as const;

/** The saved values of the fields the form shows. A level that is no longer offered to the role starts empty. */
const toFormValues = (data: Partial<EmployerProfileFormData> | undefined, role?: string): EmployerProfileFormData => {
  const values = Object.fromEntries(
    (Object.keys(formSchema.shape) as TEmployerField[]).map((key) => [key, (employerHasField(role, key) && data?.[key]) || ""]),
  ) as EmployerProfileFormData;
  if (values.founded) values.founded = new Date(values.founded).toISOString().split("T")[0];
  if (values.level && !employerLevelIsText(role) && !employerLevelOptions(role).includes(values.level)) values.level = "";
  return values;
};

interface EditEmployerPersonalInformationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: Partial<EmployerProfileFormData>;
  /** Employer role: decides which fields are shown (see utils/employerRole). */
  role?: string;
}

export default function EditEmployerPersonalInformationModal({
  isOpen,
  onClose,
  initialData,
  role,
}: EditEmployerPersonalInformationModalProps) {
  const has = (field: TEmployerField) => employerHasField(role, field);
  const nameField = employerNameField(role);
  const isCompany = usesCompanyWording(role);
  const nameLabels = NAME_LABELS[isCompany ? "companyName" : nameField];
  const t = useTranslations("modals");
  const label = useOptionLabel();
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<EmployerProfileFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: toFormValues(initialData, role),
    mode: "onChange",
  });

  // Reset form when initialData changes
  useEffect(() => {
    if (isOpen && initialData) {
      reset(toFormValues(initialData, role));
    }
  }, [isOpen, initialData, role, reset]);

  const onSubmit = async (data: EmployerProfileFormData) => {
    try {
      const formData = new FormData();

      // Create a data object with only the fields that have values
      const profileData: Record<string, string> = {};

      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== "" && value !== null) {
          profileData[key] = value;
        }
      });

      // Append the data object as JSON string to FormData
      formData.append("data", JSON.stringify(profileData));

      await updateProfile(formData).unwrap();
      toast.success(t("employer.updated"));
      onClose();
    } catch (error) {
      const errorMessage =
        error && typeof error === "object" && "data" in error
          ? (error.data as { message?: string })?.message
          : undefined;
      toast.error(errorMessage || t("employer.updateFailed"));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] p-0 flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>{t("employer.title")}</DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto flex-1 px-6 py-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <FormSection title={t(isCompany ? "employer.companyInformation" : "employer.clubInformation")}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Name of the club, school or company */}
                <FormField label={t(nameLabels[0])} error={errors[nameField]?.message}>
                  <Input
                    {...register(nameField)}
                    placeholder={t(nameLabels[1])}
                    className="bg-gray-50 border-0"
                  />
                </FormField>

                {/* Country */}
                <FormField label={t("employer.country")} error={errors.country?.message}>
                  <Select
                    value={watch("country")}
                    onValueChange={(value) =>
                      setValue("country", value, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger className="bg-gray-50 border-0 w-full">
                      <SelectValue placeholder={t("employer.selectCountry")} />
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

                {/* Phone Number */}
                <FormField label={t("employer.phoneNumber")} error={errors.phoneNumber?.message}>
                  <PhoneInput
                    value={watch("phoneNumber") ?? ""}
                    onChange={(v) => setValue("phoneNumber", v, { shouldValidate: true })}
                    placeholder={t("employer.phonePh")}
                  />
                </FormField>

                {/* Website */}
                <FormField label={t("employer.website")} error={errors.website?.message}>
                  <SocialMediaInput
                    register={register("website")}
                    value={watch("website") || ""}
                    placeholder={t("employer.websitePh")}
                    className="bg-gray-50 border-0"
                  />
                </FormField>

                {/* Address */}
                {has("address") && <FormField label={t("employer.address")} error={errors.address?.message}>
                  <Input
                    {...register("address")}
                    placeholder={t("employer.addressPh")}
                    className="bg-gray-50 border-0"
                  />
                </FormField>}

                {/* Location */}
                {has("location") && <FormField label={t("employer.location")} error={errors.location?.message}>
                  <Input
                    {...register("location")}
                    placeholder={t("employer.locationPh")}
                    className="bg-gray-50 border-0"
                  />
                </FormField>}

                {/* Founded */}
                {has("founded") && <FormField label={t("employer.founded")} error={errors.founded?.message}>
                  <DatePicker
                    value={watch("founded")}
                    onChange={(v) => setValue("founded", v, { shouldValidate: true })}
                    aria-invalid={!!errors.founded}
                    className="bg-gray-50 border-0 hover:bg-gray-50"
                  />
                </FormField>}

                {/* Level */}
                {has("level") && <FormField label={t("employer.level")} error={errors.level?.message}>
                  {employerLevelIsText(role) ? <Input
                    {...register("level")}
                    placeholder={t("employer.levelPh")}
                    className="bg-gray-50 border-0"
                  /> : <Select
                    value={watch("level")}
                    onValueChange={(value) =>
                      setValue("level", value, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger className="bg-gray-50 border-0 w-full">
                      <SelectValue placeholder={t("employer.selectLevel")} />
                    </SelectTrigger>
                    <SelectContent>
                      {employerLevelOptions(role).map((level) => (
                        <SelectItem key={level} value={level}>
                          {label("division", level)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>}
                </FormField>}

                {/* Social media */}
                <FormField label={t("employer.socialMedia")} error={errors.socialMedia?.message}>
                  <SocialMediaInput
                    register={register("socialMedia")}
                    value={watch("socialMedia") || ""}
                    className="bg-gray-50 border-0"
                  />
                </FormField>

                {/* Nationality */}
                {has("nationality") && <FormField
                  label={t("employer.nationality")}
                  error={errors.nationality?.message}
                >
                  <Input
                    {...register("nationality")}
                    placeholder={t("employer.nationalityPh")}
                    className="bg-gray-50 border-0"
                  />
                </FormField>}

                {/* FIFA license (agents) */}
                {has("fifaLicenseNumber") && <FormField
                  label={t("employer.fifaLicenseNumber")}
                  error={errors.fifaLicenseNumber?.message}
                >
                  <Input
                    {...register("fifaLicenseNumber")}
                    placeholder={t("employer.fifaLicenseNumberPh")}
                    className="bg-gray-50 border-0"
                  />
                </FormField>}

                {/* Contact */}
                {has("clubContact") && <FormField
                  label={t(isCompany ? "employer.companyContact" : "employer.clubContact")}
                  error={errors.clubContact?.message}
                >
                  <Input
                    {...register("clubContact")}
                    placeholder={t("employer.clubContactPh")}
                    className="bg-gray-50 border-0"
                  />
                </FormField>}
              </div>

              {/* Club Description - Full Width */}
              {has("clubDescription") && <div className="mt-4">
                <FormField
                  label={t(isCompany ? "employer.companyDescription" : "employer.clubDescription")}
                  error={errors.clubDescription?.message}
                >
                  <Textarea
                    {...register("clubDescription")}
                    placeholder={t(isCompany ? "employer.companyDescriptionPh" : "employer.clubDescriptionPh")}
                    className="bg-gray-50 border-0 min-h-[120px]"
                    rows={5}
                  />
                </FormField>
              </div>}
            </FormSection>
          </form>
        </div>

        {/* Action buttons - Fixed at bottom */}
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            className="bg-black hover:bg-gray-800 text-white"
            disabled={isLoading}
          >
            {isLoading ? t("common.saving") : t("employer.saveChanges")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
