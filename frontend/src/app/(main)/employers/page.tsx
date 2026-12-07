"use client";

import { ArrowRight } from "lucide-react";
import React from "react";
import { EmployerHero } from "@/components/employer/EmployerHero";
import { EmployerTrustStrip } from "@/components/employer/EmployerTrustStrip";
import { EmployerCard } from "@/components/cards/EmployerCard";
import { EmployerSearch } from "@/components/search/EmploerSearch";
import { IEmployer } from "@/types/user";
import { useGetEmployerFeaturedQuery } from "@/redux/features/employer/employerApi";
import { EmployerCardSkeletonGrid } from "@/components/skeleton";
import Link from "next/link";
import { EmployerRole } from "@/types/profile";
import { useTranslations } from "next-intl";

// Sections in the order of the client's design: clubs first
const EMPLOYER_CATEGORIES = [
  { key: "ProfessionalClub", titleKey: "professionalClubs", category: EmployerRole.PROFESSIONAL_CLUB },
  { key: "AmateurClub", titleKey: "amateurClubs", category: EmployerRole.AMATEUR_CLUB },
  { key: "Academy", titleKey: "academies", category: EmployerRole.ACADEMY },
  { key: "HighSchool", titleKey: "highSchools", category: EmployerRole.HIGH_SCHOOL },
  { key: "CollegeUniversity", titleKey: "colleges", category: EmployerRole.COLLEGE_UNIVERSITY },
  { key: "Agent", titleKey: "agents", category: EmployerRole.AGENT },
  { key: "ConsultingCompany", titleKey: "consultingCompanies", category: EmployerRole.CONSULTING_COMPANY },
] as const;

/**
 * Reusable section component for employer categories
 */
interface EmployerSectionProps {
  title: string;
  employers?: IEmployer[];
  isLoading?: boolean;
  category: string;
}

const EmployerSection = ({
  title,
  employers,
  isLoading,
  category,
}: EmployerSectionProps) => {
  const t = useTranslations("employers.page");
  return (
  <section className="my-6">
    <div className="flex items-center justify-between gap-3 py-3">
      <h2 className="border-l-4 border-yellow-300 pl-3 text-2xl font-bold text-gray-900">{title}</h2>
      <Link
        href={`/employers/search?role=${encodeURIComponent(category)}`}
        className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:underline"
      >
        {t("seeAll")}
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
      {isLoading ? (
        <EmployerCardSkeletonGrid count={4} className="contents" />
      ) : (
        employers?.map((employer) => (
          <EmployerCard key={employer._id} employer={employer} />
        ))
      )}
    </div>
  </section>
  );
};

function EmployersPage() {
  const t = useTranslations("employers.page");
  const { data: featuredEmployersData, isLoading } =
    useGetEmployerFeaturedQuery(null);

  return (
    <section>
      <EmployerHero />

      {/* Search Section */}
      <div className="bg-[#F7F6F2]">
        <EmployerSearch />
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4">
        {/* Employer Categories */}
        {EMPLOYER_CATEGORIES.map((category) => (
          <EmployerSection
            key={category.key}
            title={t(category.titleKey)}
            employers={featuredEmployersData?.data?.[category.key]}
            isLoading={isLoading}
            category={category.category}
          />
        ))}

        <EmployerTrustStrip />
      </div>
    </section>
  );
}

export default EmployersPage;
