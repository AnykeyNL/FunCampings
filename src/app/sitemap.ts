import type { MetadataRoute } from "next";
import { getCampings } from "@/lib/campings";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const campings = await getCampings();
  return [
    { url: `${base}/`, alternates: { languages: { nl: `${base}/`, en: `${base}/en` } } },
    ...campings.map((c) => ({
      url: `${base}/camping/${c.slug}`,
      alternates: { languages: { nl: `${base}/camping/${c.slug}`, en: `${base}/en/camping/${c.slug}` } },
    })),
  ];
}
