import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import administration from "@/assets/design/field-administration.webp";
import analysts from "@/assets/design/field-analysts.webp";
import coaches from "@/assets/design/field-coaches.webp";
import fitnessNutrition from "@/assets/design/field-fitness-nutrition.webp";
import players from "@/assets/design/field-players.webp";
import scouting from "@/assets/design/field-scouting.webp";

/** The keys match the backend's job "field" filter and the translation keys. */
const FIELDS: { key: string; image: StaticImageData }[] = [
  { key: "players", image: players },
  { key: "coaches", image: coaches },
  { key: "analysts", image: analysts },
  { key: "fitness-nutrition", image: fitnessNutrition },
  { key: "scouting", image: scouting },
  { key: "administration", image: administration },
];

const FieldCards = () => {
  const t = useTranslations("candidates.fields");

  return (
    <section className="py-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-2xl font-bold text-gray-900">
          {t.rich("title", { blue: (chunks) => <span className="text-[#0b2a55]">{chunks}</span> })}
        </h2>
        <Link href="/jobs" className="inline-flex items-center gap-1 text-sm font-medium text-gray-900 hover:underline">
          {t("browseAll")}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {FIELDS.map((field) => (
          <Link
            key={field.key}
            href={`/jobs?field=${field.key}`}
            className="group overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="relative">
              <Image
                src={field.image}
                alt=""
                sizes="(min-width: 1024px) 16vw, (min-width: 768px) 33vw, 50vw"
                className="w-full h-28 object-cover group-hover:scale-105 transition-transform duration-300"
              />
              {/* Small icons are served as they are: the image resizer hung on one of them at 1x screens. */}
              <Image
                src={`/design/field-${field.key}.png`}
                alt=""
                width={44}
                height={44}
                unoptimized
                className="absolute left-3 -bottom-4"
              />
            </div>
            <div className="flex items-center justify-between gap-2 px-3 pt-6 pb-3">
              <span className="min-w-0 text-sm font-semibold leading-snug text-gray-900 break-words">{t(field.key)}</span>
              <ArrowRight className="w-4 h-4 shrink-0 text-gray-700" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default FieldCards;
