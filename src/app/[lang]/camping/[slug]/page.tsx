import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyTent } from "@/components/Art";
import { AgeSticker, CampingCard } from "@/components/CampingCard";
import { AmenityIcon, Pin, TentRating, Wave } from "@/components/Icons";
import { CampingMap } from "@/components/map/CampingMap";
import { Scene } from "@/components/Scene";
import { averageRating, getCamping, getCampings, km } from "@/lib/campings";
import { localePath, locales, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { siteUrl } from "@/lib/site";

export async function generateStaticParams() {
  const slugs = (await getCampings()).map((c) => c.slug);
  // Cache Components needs at least one param at build time; campings added later render on demand.
  if (slugs.length === 0) slugs.push("_");
  return locales.flatMap((lang) => slugs.map((slug) => ({ lang, slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/camping/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const c = await getCamping(slug);
  if (!c) return {};
  const l = lang as Locale;
  return {
    title: `${c.name}, ${c.town}`,
    description: c.description[l].slice(0, 200),
    alternates: { canonical: localePath(l, `/camping/${slug}`), languages: { nl: `/camping/${slug}`, en: `/en/camping/${slug}` } },
    openGraph: { title: c.name, description: c.description[l].slice(0, 200), images: c.photos[0] ? [{ url: c.photos[0].url }] : undefined },
  };
}

export default async function CampingPage({ params }: PageProps<"/[lang]/camping/[slug]">) {
  const { lang, slug } = await params;
  const dict = await getDictionary(lang);
  const l = lang as Locale;
  const all = await getCampings();
  const c = all.find((x) => x.slug === slug);
  if (!c) notFound();
  const t = dict.camping;

  const nearby = all
    .filter((x) => x.slug !== c.slug)
    .map((x) => ({ x, d: km(c, x) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  const rating = averageRating(c);
  const ageText = c.agePolicy === "all" ? dict.age.allText : c.agePolicy === "adults" ? (c.ageMin ? dict.age.adultsMin.replace("{age}", String(c.ageMin)) : dict.age.adultsText) : dict.age.unknownText;
  const facts: [string, string][] = [
    [t.address, c.address],
    [t.pitches, c.pitches[l]],
    [t.season, c.season[l]],
    [t.price, c.price[l]],
    [t.dogs, c.dogs === "unknown" ? "" : dict.dogs[c.dogs]],
    [t.landscape, dict.setting[c.setting]],
  ];
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
  const cover = c.photos[0];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Campground",
    name: c.name,
    description: c.description[l],
    url: `${siteUrl()}${localePath(l, `/camping/${c.slug}`)}`,
    address: { "@type": "PostalAddress", streetAddress: c.address, addressLocality: c.town, addressRegion: c.province, addressCountry: "NL" },
    geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lng },
    ...(c.website ? { sameAs: c.website } : {}),
    ...(rating ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.toFixed(1), reviewCount: c.reviews.length, bestRating: 5 } } : {}),
  };
  const cardLabels = { age: dict.age, amenity: dict.amenity, sceneAlt: t.sceneAlt };

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {/* banner: the first photo, or the drawing for this kind of landscape */}
      <div className="relative isolate h-[260px] overflow-hidden bg-night md:h-[400px]">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt={cover.caption[l] || c.name} className="absolute inset-0 -z-10 h-full w-full object-cover" />
        ) : (
          <Scene setting={c.setting} label={t.sceneAlt} className="absolute inset-0 -z-10 [&>svg]:h-full [&>svg]:w-full" />
        )}
        <div className="absolute inset-x-0 top-0 -z-10 h-28 bg-gradient-to-b from-night/40 to-transparent" />
        <Wave className="absolute inset-x-0 bottom-[-1px]" />
      </div>

      <div className="mx-auto -mt-3 grid max-w-[1200px] gap-8 px-4 md:-mt-4 md:px-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <div className="pop relative rounded-[28px] bg-paper p-5 md:p-8">
            <span className="tape absolute inset-x-0 top-0" aria-hidden="true" />
            <Link href={localePath(l, "/")} className="inline-flex min-h-[44px] items-center font-bold text-link underline">
              ← {t.back}
            </Link>
            <p className="script mt-1 -rotate-1 text-2xl text-orange-ink">
              {c.town} · {c.province}
            </p>
            <h1 className="mt-1 text-[clamp(36px,6vw,64px)]">{c.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <AgeSticker age={c.agePolicy} label={dict.age[c.agePolicy]} />
              {rating && (
                <a href="#reviews" className="inline-flex items-center gap-2 font-bold">
                  <TentRating value={rating} label={`${rating.toFixed(1)} ${t.outOf}`} />
                  {rating.toFixed(1).replace(".", l === "nl" ? "," : ".")} · {c.reviews.length} {c.reviews.length === 1 ? t.reviewCount_one : t.reviewCount_other}
                </a>
              )}
            </div>
            <p className="mt-5 text-xl leading-relaxed md:text-[22px]">{c.description[l]}</p>

            <div className={`mt-6 flex items-start gap-3 rounded-2xl border-2 border-ink p-4 ${c.agePolicy === "adults" ? "bg-lilac" : "bg-sand"}`}>
              <Pin age={c.agePolicy} className="mt-0.5 h-10 w-8 shrink-0" />
              <p>
                <strong className="font-display block text-xl">{dict.age[c.agePolicy]}</strong>
                {c.ageNote[l] || ageText}
              </p>
            </div>
          </div>

          {c.amenities.length > 0 && (
            <section className="mt-10" aria-labelledby="has">
              <h2 id="has" className="text-3xl md:text-4xl">
                {t.has}
              </h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {c.amenities.map((a, i) => (
                  <li key={a} className={`flex items-center gap-3 rounded-2xl border-2 border-ink bg-paper p-3 font-bold shadow-[var(--shadow-pop-sm)] ${i % 3 === 1 ? "rotate-1" : i % 3 === 2 ? "-rotate-1" : ""}`}>
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sun/60">
                      <AmenityIcon name={a} className="h-8 w-8" />
                    </span>
                    {dict.amenity[a as keyof typeof dict.amenity] ?? a}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {c.highlights[l].length > 0 && (
            <section className="mt-10" aria-labelledby="hl">
              <h2 id="hl" className="text-3xl md:text-4xl">
                {t.highlights}
              </h2>
              <ul className="mt-4 grid gap-2.5">
                {c.highlights[l].map((h) => (
                  <li key={h} className="flex items-start gap-3 text-lg">
                    <svg viewBox="0 0 24 20" className="mt-1.5 h-4 w-5 shrink-0" aria-hidden="true">
                      <path d="M12 1 1 19h22Z" fill="#ff6b12" stroke="#14301f" strokeWidth="2" strokeLinejoin="round" />
                    </svg>
                    {h}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {c.note[l] && (
            <p className="mt-8 rounded-2xl border-2 border-dashed border-ink/50 bg-paper p-4">
              <strong>{t.note}:</strong> {c.note[l]}
            </p>
          )}

          <section className="mt-12" aria-labelledby="photos">
            <h2 id="photos" className="text-3xl md:text-4xl">
              {t.photos}
            </h2>
            {c.photos.length > 0 ? (
              <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">
                {c.photos.map((p, i) => (
                  <li key={p.id} className={`pop rounded-lg bg-white p-2 pb-3 ${i % 3 === 0 ? "-rotate-1" : i % 3 === 1 ? "rotate-1" : ""}`}>
                    <a href={p.url} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.caption[l] || c.name} width={p.width || undefined} height={p.height || undefined} loading="lazy" className="aspect-[4/3] w-full rounded object-cover" />
                    </a>
                    {(p.caption[l] || p.credit) && (
                      <p className="mt-2 px-1 text-sm">
                        {p.caption[l]}
                        {p.credit && (
                          <span className="block text-muted">
                            {t.photoBy} {p.credit}
                          </span>
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-5 flex flex-wrap items-center gap-5">
                <div className="flex" aria-hidden="true">
                  {["-rotate-6", "rotate-3 -ml-6", "-rotate-2 -ml-6"].map((r, i) => (
                    <div key={i} className={`h-28 w-24 rounded-md border-2 border-ink bg-white p-1.5 pb-5 shadow-[var(--shadow-pop-sm)] ${r}`}>
                      <div className="h-full rounded-sm border-2 border-dashed border-ink/30 bg-sand" />
                    </div>
                  ))}
                </div>
                <p className="max-w-xs text-muted">{t.photosEmpty}</p>
              </div>
            )}
          </section>

          <section id="reviews" className="mt-12 scroll-mt-6" aria-labelledby="rev">
            <h2 id="rev" className="text-3xl md:text-4xl">
              {t.reviews}
            </h2>
            {c.reviews.length > 0 ? (
              <ul className="mt-5 grid gap-4">
                {c.reviews.map((r) => (
                  <li key={r.id} className="pop rounded-[var(--radius-card)] bg-paper p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <TentRating value={r.rating} label={`${r.rating} ${t.outOf}`} />
                      <p className="text-sm text-muted">
                        {r.author}
                        {r.visited && ` · ${t.visited} ${r.visited}`}
                      </p>
                    </div>
                    {(r.title[l] || r.title.nl) && <h3 className="mt-3 text-2xl">{r.title[l] || r.title.nl}</h3>}
                    <p className="mt-2 whitespace-pre-line">{r.body[l] || r.body.nl}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-5 flex flex-wrap items-center gap-5">
                <EmptyTent className="h-24 w-36" />
                <p className="max-w-xs text-muted">{t.reviewsEmpty}</p>
              </div>
            )}
          </section>
        </div>

        {/* side column */}
        <aside className="grid content-start gap-6 lg:sticky lg:top-4 lg:self-start">
          <div className="pop rounded-[var(--radius-card)] bg-paper p-5">
            <h2 className="text-2xl">{t.facts}</h2>
            <dl className="mt-3 grid grid-cols-[104px_minmax(0,1fr)] text-[16px]">
              {facts
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="col-span-2 grid grid-cols-subgrid border-t border-line py-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-bold">{v}</dd>
                  </div>
                ))}
            </dl>
            <div className="mt-4 grid gap-3">
              {c.website && (
                <a href={c.website} target="_blank" rel="noopener" className="pop rounded-full bg-orange px-5 py-3 text-center text-lg font-bold">
                  {t.website} ↗
                </a>
              )}
              <a href={directions} target="_blank" rel="noopener" className="pop rounded-full bg-paper px-5 py-3 text-center text-lg font-bold">
                {t.directions} ↗
              </a>
            </div>
          </div>
          <div>
            <h2 className="mb-3 text-2xl">{t.where}</h2>
            <div className="pop relative h-[300px] overflow-hidden rounded-[var(--radius-card)] bg-sea">
              <CampingMap
                pins={[{ slug: c.slug, name: c.name, town: c.town, age: c.agePolicy, lat: c.lat, lng: c.lng }]}
                active={c.slug}
                focus={{ lat: c.lat, lng: c.lng, zoom: 8.5 }}
                labels={dict.explore}
                className="absolute inset-0"
              />
            </div>
            {c.approx && <p className="mt-2 text-sm text-muted">{t.approx}</p>}
          </div>
        </aside>
      </div>

      <section className="mx-auto mt-14 max-w-[1200px] px-4 md:px-8" aria-labelledby="near">
        <h2 id="near" className="text-3xl md:text-4xl">
          {t.nearby}
        </h2>
        <ul className="mt-5 grid gap-4 lg:grid-cols-3">
          {nearby.map(({ x, d }) => (
            <li key={x.slug}>
              <CampingCard
                c={{ slug: x.slug, href: localePath(l, `/camping/${x.slug}`), name: x.name, town: x.town, province: x.province, age: x.agePolicy, setting: x.setting, amenities: x.amenities.slice(0, 4), blurb: "" }}
                labels={cardLabels}
                extra={`${d} ${t.kmAway}`}
              />
            </li>
          ))}
        </ul>
        {c.sources.length > 0 && (
          <p className="mt-10 text-sm text-muted">
            {t.sourcesIntro} {t.sources}:{" "}
            {c.sources.map((s, i) => (
              <span key={s.url}>
                {i > 0 && ", "}
                <a href={s.url} target="_blank" rel="noopener nofollow" className="underline">
                  {s.label}
                </a>
              </span>
            ))}
            .
          </p>
        )}
      </section>
    </article>
  );
}
