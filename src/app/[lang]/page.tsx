import { HeroArt } from "@/components/Art";
import { Explorer, type ExplorerItem } from "@/components/Explorer";
import { Wave } from "@/components/Icons";
import { getCampings } from "@/lib/campings";
import { localePath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const locale = lang as Locale;
  const campings = await getCampings();

  const items: ExplorerItem[] = campings.map((c) => ({
    slug: c.slug,
    href: localePath(locale, `/camping/${c.slug}`),
    name: c.name,
    town: c.town,
    province: c.province,
    age: c.agePolicy,
    setting: c.setting,
    amenities: c.amenities,
    blurb: c.description[locale],
    lat: c.lat,
    lng: c.lng,
    search: fold([c.name, c.town, c.province, c.description[locale], ...c.highlights[locale], ...c.amenities.map((a) => dict.amenity[a as keyof typeof dict.amenity] ?? "")].join(" ")),
  }));
  const stats: [number, string, string][] = [
    [campings.length, dict.hero.statCampings, "bg-sun -rotate-3"],
    [new Set(campings.map((c) => c.province)).size, dict.hero.statProvinces, "bg-paper rotate-2"],
    [campings.filter((c) => c.agePolicy === "adults").length, dict.hero.statAdults, "bg-plum text-white -rotate-1"],
  ];

  return (
    <>
      <section className="relative isolate overflow-hidden bg-night text-cream">
        <HeroArt className="absolute inset-0 -z-10 h-full w-full" />
        <div className="mx-auto flex min-h-[560px] max-w-[1500px] flex-col px-5 pb-[230px] pt-28 md:min-h-[640px] md:px-8 md:pb-[270px] md:pt-32">
          <p className="script -rotate-2 text-3xl text-sun md:text-4xl">{dict.hero.kicker}</p>
          <h1 className="mt-2 max-w-[13ch] text-[clamp(44px,8.500vw,104px)] [text-shadow:0_3px_0_#0f3247]">{dict.hero.title}</h1>
          <p className="mt-4 max-w-xl text-lg text-cream/95 [text-shadow:0_1px_8px_#0f3247] md:text-xl">{dict.hero.intro}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a href="#kaart" className="pop rounded-full bg-orange px-6 py-3 text-lg font-bold text-ink">
              {dict.hero.cta} ↓
            </a>
            <ul className="flex flex-wrap gap-3">
              {stats
                .filter(([n]) => n > 0)
                .map(([n, label, look]) => (
                  <li key={label} className={`rounded-2xl border-2 border-ink px-3 py-1.5 text-ink shadow-[var(--shadow-pop-sm)] ${look}`}>
                    <span className="font-display text-2xl">{n}</span> <span className="text-sm font-bold">{label}</span>
                  </li>
                ))}
            </ul>
          </div>
        </div>
        <Wave className="absolute inset-x-0 bottom-[-1px]" />
      </section>
      <div className="pt-6 md:pt-8">
        <Explorer items={items} dict={{ explore: dict.explore, age: dict.age, amenity: dict.amenity, camping: dict.camping }} />
      </div>
    </>
  );
}
