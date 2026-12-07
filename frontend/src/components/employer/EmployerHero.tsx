import Image from "next/image";
import { useTranslations } from "next-intl";
import heroImg from "@/assets/design/employers-hero.webp";

/** Wide banner at the top of the Employers page. */
export const EmployerHero = () => {
  const t = useTranslations("employers.hero");

  return (
    <section className="relative overflow-hidden bg-[#07111f] text-white">
      <Image src={heroImg} alt="" fill priority sizes="100vw" className="object-cover object-[75%_30%]" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#07111f] via-[#07111f]/70 to-transparent" />
      <div className="relative container mx-auto px-4 py-10 md:py-16">
        <h1 className="text-3xl md:text-5xl font-extrabold uppercase italic leading-tight max-w-xl">
          {t.rich("title", {
            yellow: (chunks) => <span className="block text-yellow-300">{chunks}</span>,
          })}
        </h1>
        <p className="mt-4 max-w-md border-l-4 border-yellow-300 pl-3 text-sm md:text-base text-gray-100">
          {t("text")}
        </p>
      </div>
    </section>
  );
};
