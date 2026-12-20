import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("pages");
  return { title: t("candidatesPage.metaTitle") };
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
