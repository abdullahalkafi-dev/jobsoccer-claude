import Image, { type StaticImageData } from "next/image";
import { useTranslations } from "next-intl";
import interviewImg from "@/assets/design/video-interview.webp";
import methodologyImg from "@/assets/design/video-methodology.webp";

const POINTS = [1, 2, 3, 4] as const;

const Guide = ({ kind, image }: { kind: "interview" | "methodology"; image: StaticImageData }) => {
  const t = useTranslations(`candidates.videoGuide.${kind}`);
  const tVideos = useTranslations("profile.videos");

  return (
    <section className="grid grid-cols-1 md:grid-cols-[3fr_2fr] xl:grid-cols-[1fr_420px] overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div>
        <h2 className="bg-primary px-6 py-5 text-2xl md:text-3xl font-extrabold text-gray-900">{t("title")}</h2>
        <div className="p-6">
          <p className="text-gray-700 leading-relaxed">{t("intro")}</p>
          <ul className="mt-5 space-y-4">
            {POINTS.map((n) => (
              <li key={n} className="flex items-start gap-3">
                <Image src={`/design/${kind}-${n}.svg`} alt="" width={36} height={36} unoptimized className="shrink-0" />
                <div>
                  <p className="font-semibold text-gray-900">{t(`point${n}Title`)}</p>
                  <p className="text-sm text-gray-600">{t(`point${n}Text`)}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm font-medium text-gray-700">{tVideos("subtitles")}</p>
        </div>
      </div>
      <div className="relative min-h-80 md:min-h-96">
        <Image src={image} alt="" fill sizes="(min-width: 1280px) 420px, (min-width: 768px) 40vw, 100vw" className={`object-cover ${kind === "interview" ? "object-[center_20%]" : "object-[center_22%]"}`} />
      </div>
    </section>
  );
};

const VideoGuideSections = () => (
  <div className="space-y-6 py-6">
    <Guide kind="interview" image={interviewImg} />
    <Guide kind="methodology" image={methodologyImg} />
  </div>
);

export default VideoGuideSections;
