import type { AgePolicy } from "@/lib/amenities";

/** Colours of a map pin per age policy: [fill, tent, outline]. */
export const PIN_COLORS: Record<AgePolicy, [string, string, string]> = {
  all: ["#ff6b12", "#fff", "#7a2600"],
  adults: ["#7a1f63", "#fff", "#3b0b30"],
  unknown: ["#fffaf0", "#ff6b12", "#7a2600"],
};

/** The pin as an SVG string (Leaflet needs HTML) and as a component. */
export function pinSvg(age: AgePolicy) {
  const [f, t, s] = PIN_COLORS[age] ?? PIN_COLORS.unknown;
  return `<svg viewBox="0 0 28 36" aria-hidden="true"><path d="M14 35C10 28 1 22 1 13a13 13 0 0 1 26 0c0 9-9 15-13 22Z" fill="${f}" stroke="${s}" stroke-width="1.6"/><path d="M14 5.500 5.500 19H12l2-5 2 5h6.500Z" fill="${t}"/></svg>`;
}
export function Pin({ age, className = "" }: { age: AgePolicy; className?: string }) {
  const [f, t, s] = PIN_COLORS[age] ?? PIN_COLORS.unknown;
  return (
    <svg viewBox="0 0 28 36" aria-hidden="true" className={className}>
      <path d="M14 35C10 28 1 22 1 13a13 13 0 0 1 26 0c0 9-9 15-13 22Z" fill={f} stroke={s} strokeWidth="1.6" />
      <path d="M14 5.500 5.500 19H12l2-5 2 5h6.500Z" fill={t} />
    </svg>
  );
}

const S = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Hand-drawn style icons, one per amenity. The accent colour fills, the line colour follows the text. */
export function AmenityIcon({ name, className = "h-6 w-6" }: { name: string; className?: string }) {
  const body = ICONS[name] ?? ICONS.quiet;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`shrink-0 ${className}`}>
      {body}
    </svg>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  pool: (
    <>
      <path d="M3 22q3.300-3 6.500 0t6.500 0 6.500 0 6.500 0v6H3Z" fill="#7fd0ea" />
      <path {...S} d="M3 22q3.300-3 6.500 0t6.500 0 6.500 0 6.500 0M3 27q3.300-3 6.500 0t6.500 0 6.500 0 6.500 0" />
      <path {...S} d="M11 19V7a3 3 0 0 1 6 0M20 19V7a3 3 0 0 1 6 0M11 11h9M11 15.500h9" />
    </>
  ),
  sauna: (
    <>
      <path d="M6 16h20l-2 12H8Z" fill="#e0a45c" />
      <path {...S} d="M6 16h20l-2 12H8ZM7 21h18M4 16h24" />
      <path {...S} d="M11 11c-2-2 2-3 0-6M16 11c-2-2 2-3 0-6M21 11c-2-2 2-3 0-6" stroke="#ff6b12" />
    </>
  ),
  hottub: (
    <>
      <path d="M4 15h24v8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z" fill="#c98a4b" />
      <path d="M6 15h20v3q-2.500 2-5 0t-5 0-5 0-5 0Z" fill="#7fd0ea" />
      <path {...S} d="M4 15h24v8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM12 19v9M20 19v9" />
      <circle cx="10" cy="8" r="2" {...S} />
      <circle cx="17" cy="5" r="1.500" {...S} />
      <circle cx="22" cy="9.500" r="2.200" {...S} />
    </>
  ),
  swim: (
    <>
      <circle cx="22" cy="9" r="3" {...S} fill="#ffc94a" />
      <path {...S} d="M5 18l7-6 5 4 4-2" />
      <path d="M3 22q3.300-3 6.500 0t6.500 0 6.500 0 6.500 0v6H3Z" fill="#7fd0ea" />
      <path {...S} d="M3 22q3.300-3 6.500 0t6.500 0 6.500 0 6.500 0M3 27q3.300-3 6.500 0t6.500 0 6.500 0 6.500 0" />
    </>
  ),
  campfire: (
    <>
      <path d="M16 3c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-4 3-7 1 2 2 3 3 3 1-3 0-6 1-9Z" fill="#ff6b12" />
      <path d="M16 12c.500 2.500 3 3.500 3 6a3 3 0 0 1-6 0c0-1.500 1-2.500 1.500-3.500.500 1 1 1.500 1.500 1.500Z" fill="#ffc94a" />
      <path {...S} d="M16 3c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-4 3-7 1 2 2 3 3 3 1-3 0-6 1-9ZM5 29l22-5M5 24l22 5" />
    </>
  ),
  restaurant: (
    <>
      <circle cx="16" cy="17" r="9" {...S} fill="#fffaf0" />
      <circle cx="16" cy="17" r="4.500" fill="#ffc94a" />
      <path {...S} d="M4 4v6a2 2 0 0 0 4 0V4M6 4v24M28 28V4c-3 2-4 6-4 10h4" />
    </>
  ),
  rentals: (
    <>
      <path d="M5 15 16 5l11 10v13H5Z" fill="#e0a45c" />
      <path d="M13 28v-8h6v8Z" fill="#7a2600" />
      <path {...S} d="M5 15v13h22V15M2 17 16 5l14 12M13 28v-8h6v8M21 6V3h3v6" />
    </>
  ),
  kids: (
    <>
      <path d="M16 3 26 13 16 21 6 13Z" fill="#ff6b12" />
      <path d="M16 3v18L6 13Z" fill="#ffc94a" />
      <path {...S} d="M16 3 26 13 16 21 6 13ZM16 3v18M6 13h20M16 21c0 3 3 3 3 5s-3 2-3 4" />
    </>
  ),
  quiet: (
    <>
      <path d="M22 20A10 10 0 0 1 12 6a10 10 0 1 0 14 12 9 9 0 0 1-4 2Z" {...S} fill="#ffc94a" />
      <path {...S} d="M19 5h5l-5 6h5M25 12h3l-3 3.500h3" />
    </>
  ),
  carfree: (
    <>
      <path d="M6 19l2-6a3 3 0 0 1 3-2h10a3 3 0 0 1 3 2l2 6v5H6Z" fill="#bfe3f2" />
      <path {...S} d="M6 19l2-6a3 3 0 0 1 3-2h10a3 3 0 0 1 3 2l2 6v5H6ZM6 19h20M9 24v2M23 24v2" />
      <path d="M4 4l24 24" stroke="#d8342a" strokeWidth="3.200" strokeLinecap="round" />
    </>
  ),
  dogs: (
    <>
      <path d="M16 15c-4 0-8 5-8 9s4 4 8 3 8 1 8-3-4-9-8-9Z" {...S} fill="#c98a4b" />
      <ellipse cx="7" cy="12" rx="2.600" ry="3.600" {...S} fill="#c98a4b" />
      <ellipse cx="25" cy="12" rx="2.600" ry="3.600" {...S} fill="#c98a4b" />
      <ellipse cx="12.500" cy="6.500" rx="2.600" ry="3.600" {...S} fill="#c98a4b" />
      <ellipse cx="19.500" cy="6.500" rx="2.600" ry="3.600" {...S} fill="#c98a4b" />
    </>
  ),
};

/** 1 to 5 small tents as a rating. */
export function TentRating({ value, label, className = "" }: { value: number; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={`inline-flex gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <svg key={i} viewBox="0 0 24 20" className="h-5 w-6" aria-hidden="true">
            <path d="M12 2 2 18h20Z" fill="#fffaf0" stroke="#14301f" strokeWidth="1.600" strokeLinejoin="round" />
            <path d="M12 2 2 18h20Z" fill="#ff6b12" style={{ clipPath: `inset(0 ${100 - fill * 100}% 0 0)` }} />
            <path d="M12 2 2 18h20ZM12 9l-3 9h6Z" fill="none" stroke="#14301f" strokeWidth="1.600" strokeLinejoin="round" />
          </svg>
        );
      })}
    </span>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
        <circle cx="24" cy="24" r="22" fill="#ffc94a" stroke="#14301f" strokeWidth="2.500" />
        <g stroke="#14301f" strokeWidth="2" strokeLinecap="round">
          <path d="M24 5v4M11 10l2.500 3M37 10l-2.500 3M5 22h4M43 22h-4" />
        </g>
        <path d="M24 14 8 38h32Z" fill="#ff6b12" stroke="#14301f" strokeWidth="2.500" strokeLinejoin="round" />
        <path d="M24 14 14 38h20Z" fill="#fffaf0" stroke="#14301f" strokeWidth="2" strokeLinejoin="round" />
        <path d="M24 24 19 38h10Z" fill="#14301f" />
      </svg>
      <span className="leading-none">
        <span className="script block -rotate-3 text-[22px] text-orange-ink">Fun</span>
        <span className="font-display -mt-0.5 block text-[22px] uppercase tracking-tight">Campings</span>
      </span>
    </span>
  );
}

/** Wavy edge between two coloured bands. */
export function Wave({ className = "", fill = "var(--color-cream)" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true" className={`block h-[36px] w-full md:h-[60px] ${className}`}>
      <path d="M0 60V28c120-30 240-30 360-4s240 34 360 8 240-36 360-14 240 30 360 6v36Z" fill={fill} />
    </svg>
  );
}

export function Compass({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" className={className}>
      <circle cx="40" cy="40" r="30" fill="#fffaf0" stroke="#14301f" strokeWidth="2.500" />
      <circle cx="40" cy="40" r="23" fill="none" stroke="#14301f" strokeWidth="1" strokeDasharray="2 4" />
      <path d="M40 14 46 40 40 66 34 40Z" fill="#14301f" />
      <path d="M40 14 46 40H34Z" fill="#ff6b12" stroke="#14301f" strokeWidth="1.500" strokeLinejoin="round" />
      <path d="M14 40 40 35 66 40 40 45Z" fill="#fffaf0" stroke="#14301f" strokeWidth="1.500" strokeLinejoin="round" />
      <circle cx="40" cy="40" r="3" fill="#ffc94a" stroke="#14301f" strokeWidth="1.500" />
      <text x="40" y="10" textAnchor="middle" fontSize="11" fontWeight="800" fill="#14301f" fontFamily="var(--font-display)">N</text>
    </svg>
  );
}
