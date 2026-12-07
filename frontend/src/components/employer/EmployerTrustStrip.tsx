import { Briefcase, Globe, ShieldCheck, Users } from "lucide-react";
import { useTranslations } from "next-intl";

const ITEMS = [
  { key: "verified", Icon: ShieldCheck },
  { key: "connection", Icon: Users },
  { key: "opportunities", Icon: Briefcase },
  { key: "reach", Icon: Globe },
] as const;

export const EmployerTrustStrip = () => {
  const t = useTranslations("employers.trust");

  return (
    <ul className="my-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-2xl border border-gray-200 bg-white p-5">
      {ITEMS.map(({ key, Icon }) => (
        <li key={key} className="flex items-center gap-3">
          <Icon className="w-8 h-8 shrink-0 text-gray-900" />
          <div>
            <p className="font-semibold text-gray-900">{t(`${key}Title`)}</p>
            <p className="text-sm text-gray-500">{t(`${key}Text`)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
};
