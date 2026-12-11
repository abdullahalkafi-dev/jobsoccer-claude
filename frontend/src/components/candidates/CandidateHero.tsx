import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import heroImg from "@/assets/design/candidates-hero.webp";
import { JobCard } from "@/components/cards/JobCard";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetNewFourJobsQuery } from "@/redux/features/job/jobApi";
import { useAppSelector } from "@/redux/hooks";
import { TJob } from "@/types/job";

const FEATURES = [1, 2, 3, 4] as const;

/** Top of the Candidates page: the banner on the left, the newest jobs on the right. */
const CandidateHero = () => {
  const t = useTranslations("candidates.hero");
  const token = useAppSelector((state) => state.auth.token);
  const { data: jobsData, isLoading } = useGetNewFourJobsQuery(undefined);
  const jobs: TJob[] = jobsData?.data || [];

  return (
    <section className="grid grid-cols-1 lg:grid-cols-5 xl:grid-cols-3 gap-4 py-6">
      <div className="relative lg:col-span-3 xl:col-span-2 overflow-hidden rounded-2xl bg-[#07111f] text-white flex flex-col justify-between">
        <Image
          src={heroImg}
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 65vw, 100vw"
          className="object-cover object-right-top"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07111f] via-[#07111f]/40 to-transparent" />
        <div className="relative p-6 md:p-8">
          <h1 className="text-3xl md:text-4xl xl:text-5xl font-extrabold uppercase italic leading-tight max-w-lg">
            {t.rich("title", {
              yellow: (chunks) => <span className="block text-yellow-300">{chunks}</span>,
            })}
          </h1>
          <p className="mt-4 max-w-sm text-sm md:text-base text-gray-100">{t("text")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={token ? "/profile" : "/signup"}
              className="inline-flex items-center gap-2 rounded-lg bg-yellow-300 px-5 py-3 text-sm font-semibold text-black hover:bg-yellow-400 transition-colors"
            >
              {t("createProfile")}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/jobs"
              className="inline-flex items-center rounded-lg border border-white px-5 py-3 text-sm font-semibold hover:bg-white/10 transition-colors"
            >
              {t("exploreJobs")}
            </Link>
          </div>
        </div>
        <ul className="relative grid grid-cols-2 md:grid-cols-4 gap-3 xl:gap-4 bg-[#07111f]/85 p-4 md:p-6 text-center">
          {FEATURES.map((n) => (
            <li key={n} className="flex flex-col items-center">
              <Image src={`/design/hero-${n}.svg`} alt="" width={44} height={44} unoptimized />
              <p className="mt-2 text-sm font-semibold">{t(`feature${n}Title`)}</p>
              <p className="mt-1 text-xs text-gray-300">{t(`feature${n}Text`)}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-2 xl:col-span-1 rounded-2xl border border-gray-200 bg-white p-3 xl:p-4 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-xl font-bold text-gray-900">{t("jobPostings")}</h2>
          <Link href="/jobs" className="inline-flex items-center gap-1 text-sm font-medium text-gray-900 hover:underline">
            {t("viewAllJobs")}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-20 w-full rounded-xl" />)
          ) : jobs.length > 0 ? (
            jobs.map((job) => <JobCard key={job._id} job={job} variant="row" />)
          ) : (
            <p className="text-center text-gray-500 py-8">{t("noJobs")}</p>
          )}
        </div>
      </div>
    </section>
  );
};

export default CandidateHero;
