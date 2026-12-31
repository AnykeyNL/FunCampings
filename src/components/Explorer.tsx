"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AMENITIES, type AgePolicy } from "@/lib/amenities";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { AgeSticker, CampingCard, type CardData } from "./CampingCard";
import { AmenityIcon, Compass, Pin } from "./Icons";
import { CampingMap, type MapPin } from "./map/CampingMap";
import { Scene } from "./Scene";

export type ExplorerItem = CardData & { lat: number; lng: number; search: string };

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

/** The heart of the home page: the map, the filters and the list, all showing the same selection. */
export function Explorer({ items, dict }: { items: ExplorerItem[]; dict: Pick<Dictionary, "explore" | "age" | "amenity" | "camping"> }) {
  const t = dict.explore;
  const [q, setQ] = useState("");
  const [age, setAge] = useState<AgePolicy | "">("");
  const [wants, setWants] = useState<string[]>([]);
  const [province, setProvince] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const provinces = useMemo(() => [...new Set(items.map((i) => i.province))].sort((a, b) => a.localeCompare(b)), [items]);
  const pins: MapPin[] = useMemo(() => items.map((i) => ({ slug: i.slug, name: i.name, town: i.town, age: i.age, lat: i.lat, lng: i.lng })), [items]);
  const shown = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    return items.filter(
      (i) => (!age || i.age === age) && (!province || i.province === province) && wants.every((w) => i.amenities.includes(w)) && words.every((w) => i.search.includes(w)),
    );
  }, [items, q, age, wants, province]);
  const filtered = Boolean(q || age || wants.length || province);
  const selected = items.find((i) => i.slug === active) ?? null;
  const counts = useMemo(() => Object.fromEntries(AMENITIES.map((a) => [a, items.filter((i) => i.amenities.includes(a)).length])), [items]);

  const clear = () => {
    setQ("");
    setAge("");
    setWants([]);
    setProvince("");
  };
  const toggle = (a: string) => setWants((w) => (w.includes(a) ? w.filter((x) => x !== a) : [...w, a]));
  const chip = (on: boolean) =>
    `inline-flex min-h-[42px] items-center gap-1.5 rounded-full border-2 border-ink px-3 text-[15px] font-bold transition-colors ${on ? "bg-ink text-cream shadow-none" : "bg-paper hover:bg-sun"}`;

  return (
    <section id="kaart" aria-labelledby="explore-title" className="mx-auto grid max-w-[1500px] scroll-mt-4 gap-6 px-4 md:px-8 lg:grid-cols-[minmax(360px,460px)_minmax(0,1fr)]">
      {/* map */}
      <div className="lg:order-2">
        <div className="pop relative h-[64dvh] min-h-[380px] overflow-hidden rounded-[28px] bg-sea lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)]">
          <CampingMap pins={pins} visible={filtered ? shown.map((s) => s.slug) : null} active={hover ?? active} onSelect={setActive} labels={t} className="absolute inset-0" />
          <Compass className="pointer-events-none absolute left-3 top-3 z-[500] h-16 w-16 md:h-20 md:w-20" />
          <div className="pointer-events-none absolute bottom-7 right-2 z-[500] hidden rounded-2xl border-2 border-ink bg-paper/95 px-3 py-2 text-[13px] font-bold sm:block" aria-hidden="true">
            {(["all", "adults", "unknown"] as const).map((a) => (
              <div key={a} className="flex items-center gap-2 py-0.5">
                <Pin age={a} className="h-5 w-4" />
                {dict.age[a]}
              </div>
            ))}
          </div>
          {selected && (
            <div className="absolute inset-x-3 bottom-3 z-[600] mx-auto max-w-md sm:bottom-6">
              <div className="pop relative grid grid-cols-[96px_minmax(0,1fr)] overflow-hidden rounded-[var(--radius-card)] bg-paper">
                <Scene setting={selected.setting} label={dict.camping.sceneAlt} className="relative border-r-2 border-ink bg-sky [&>svg]:absolute [&>svg]:inset-0" />
                <div className="grid gap-1.5 p-3 pr-10">
                  <p className="font-display text-xl leading-tight">{selected.name}</p>
                  <p className="text-sm text-muted">
                    {selected.town}, {selected.province}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <AgeSticker age={selected.age} label={dict.age[selected.age]} small />
                    {selected.amenities.slice(0, 6).map((a) => (
                      <AmenityIcon key={a} name={a} className="h-5 w-5" />
                    ))}
                  </div>
                  <Link href={selected.href} className="mt-1 w-fit rounded-full border-2 border-ink bg-orange px-4 py-1.5 text-[15px] font-bold text-ink hover:bg-sun">
                    {t.view} →
                  </Link>
                </div>
                <button type="button" onClick={() => setActive(null)} aria-label="×" className="absolute right-1.5 top-1.5 grid h-9 w-9 place-items-center rounded-full text-2xl leading-none hover:bg-sand">
                  ×
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* filters and list */}
      <div className="min-w-0 lg:order-1">
        <div className="relative rounded-[var(--radius-card)] border-2 border-ink bg-sand p-4 pt-6 shadow-[var(--shadow-pop)]">
          <span className="tape absolute inset-x-0 top-0" aria-hidden="true" />
          <h2 id="explore-title" className="text-[34px]">
            {t.title}
          </h2>
          <label className="mt-3 block">
            <span className="sr-only">{t.searchLabel}</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.search}
              className="h-12 w-full rounded-full border-2 border-ink bg-paper px-5 text-base placeholder:text-muted"
            />
          </label>
          <fieldset className="mt-4">
            <legend className="script mb-1.5 text-2xl text-orange-ink">{t.age}</legend>
            <div className="flex flex-wrap gap-2">
              {(["all", "adults", "unknown"] as const).map((a) => (
                <button key={a} type="button" aria-pressed={age === a} onClick={() => setAge(age === a ? "" : a)} className={chip(age === a)}>
                  <Pin age={a} className="h-5 w-4" />
                  {dict.age[a]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-4">
            <legend className="script mb-1.5 text-2xl text-orange-ink">{t.amenities}</legend>
            <div className="flex flex-wrap gap-2">
              {AMENITIES.filter((a) => counts[a] > 0).map((a) => (
                <button key={a} type="button" aria-pressed={wants.includes(a)} onClick={() => toggle(a)} className={chip(wants.includes(a))}>
                  <AmenityIcon name={a} className="h-5 w-5" />
                  {dict.amenity[a]}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="mt-4 block">
            <span className="script mb-1.5 block text-2xl text-orange-ink">{t.province}</span>
            <select value={province} onChange={(e) => setProvince(e.target.value)} className="h-12 w-full rounded-full border-2 border-ink bg-paper px-4 text-base font-bold">
              <option value="">{t.allProvinces}</option>
              {provinces.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 flex min-h-[44px] items-center justify-between gap-3 px-1">
          <p aria-live="polite" className="font-display text-2xl">
            <span className="text-orange-ink">{shown.length}</span> {shown.length === 1 ? t.count_one : t.count_other}
          </p>
          {filtered && (
            <button type="button" onClick={clear} className="min-h-[44px] font-bold text-link underline">
              {t.clear}
            </button>
          )}
        </div>
        {shown.length === 0 ? (
          <p className="rounded-[var(--radius-card)] border-2 border-dashed border-ink/40 p-6 text-center">{t.empty}</p>
        ) : (
          <ul className="grid gap-4">
            {shown.map((c) => (
              <li key={c.slug}>
                <CampingCard c={c} labels={{ age: dict.age, amenity: dict.amenity, sceneAlt: dict.camping.sceneAlt }} active={c.slug === active} onHover={setHover} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
