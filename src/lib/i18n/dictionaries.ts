import "server-only";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import nl from "@/dictionaries/nl.json";

export type Dictionary = typeof nl;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  nl: async () => nl,
  en: () => import("@/dictionaries/en.json").then((m) => m.default),
};

export async function getDictionary(locale: string): Promise<Dictionary> {
  if (!isLocale(locale)) notFound();
  return dictionaries[locale]();
}
