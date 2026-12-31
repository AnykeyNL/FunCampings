import Link from "next/link";
import type { AgePolicy } from "@/lib/amenities";
import { AmenityIcon, Pin } from "./Icons";
import { Scene } from "./Scene";

export type CardData = {
  slug: string;
  href: string;
  name: string;
  town: string;
  province: string;
  age: AgePolicy;
  setting: string;
  amenities: string[];
  blurb: string;
};

export function AgeSticker({ age, label, small = false }: { age: AgePolicy; label: string; small?: boolean }) {
  const look = age === "adults" ? "bg-plum text-white" : age === "all" ? "bg-sun text-ink" : "bg-paper text-ink";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink font-bold ${look} ${small ? "px-2 py-0.5 text-[13px]" : "px-3 py-1 text-sm"}`}>
      <Pin age={age} className={small ? "h-4 w-3" : "h-5 w-4"} />
      {label}
    </span>
  );
}

/** A camping as a small postcard: drawing, name, age sticker and amenity icons. */
export function CampingCard({
  c,
  labels,
  active = false,
  onHover,
  extra,
}: {
  c: CardData;
  labels: { age: Record<string, string>; amenity: Record<string, string>; sceneAlt: string };
  active?: boolean;
  onHover?: (slug: string | null) => void;
  extra?: string;
}) {
  return (
    <Link
      href={c.href}
      id={`card-${c.slug}`}
      onMouseEnter={onHover ? () => onHover(c.slug) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
      onFocus={onHover ? () => onHover(c.slug) : undefined}
      onBlur={onHover ? () => onHover(null) : undefined}
      className={`pop group block overflow-hidden rounded-[var(--radius-card)] bg-paper ${active ? "ring-4 ring-orange" : ""}`}
    >
      <Scene setting={c.setting} label={labels.sceneAlt} className="h-[92px] border-b-2 border-ink bg-sky" />
      <div className="grid content-start gap-1.5 p-3.5">
        <h3 className="text-[21px] group-hover:text-orange-ink">{c.name}</h3>
        <p className="text-[15px] text-muted">
          {c.town}, {c.province}
          {extra && <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-[13px] font-bold text-ink">{extra}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <AgeSticker age={c.age} label={labels.age[c.age]} small />
          <span className="flex flex-wrap gap-1" aria-hidden={c.amenities.length === 0}>
            {c.amenities.map((a) => (
              <span key={a} title={labels.amenity[a]} className="grid h-8 w-8 place-items-center rounded-full bg-sand">
                <AmenityIcon name={a} className="h-5 w-5" />
                <span className="sr-only">{labels.amenity[a]}</span>
              </span>
            ))}
          </span>
        </div>
      </div>
    </Link>
  );
}
