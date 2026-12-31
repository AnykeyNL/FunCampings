/* The site's own drawings. Pure SVG, no images to download. Small movements are CSS (globals.css). */

const pine = (x: number, y: number, k: number, fill: string, key?: string | number) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M-3 0h6v-14h-6z" fill="#4a2f1c" />
    <path d="M0-92C-13-66-20-50-26-34h12c-6 12-12 18-18 24h64c-6-6-12-12-18-24h12C20-50 13-66 0-92Z" fill={fill} />
    <path d="M0-92C13-66 20-50 26-34H14c6 12 12 18 18 24H0Z" fill="#0002" />
  </g>
);

const tent = (x: number, y: number, k: number, main: string, side: string, key?: string | number) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M-74 3H100l-24 10H-52Z" fill="#0003" />
    <path d="M0-62 34-54 92 2H52Z" fill={side} />
    <path d="M0-62-62 2H52Z" fill={main} />
    <path d="M0-62-20 2h34Z" fill="#2a1408" />
    <path d="M0-62-20 2h-9Z" fill="#fff5" />
    <path d="M0-62v-12" stroke="#2a1408" strokeWidth="2.500" />
    <path d="M0-74l16 5-16 5Z" fill="#ffc94a" className="sway" />
  </g>
);

function Campfire({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <ellipse cx="0" cy="4" rx="70" ry="14" fill="#ffb347" opacity=".35" className="bulb" />
      <circle cx="-6" cy="-52" r="3" fill="#ffc94a" className="spark" />
      <circle cx="8" cy="-46" r="2.500" fill="#ff8a3c" className="spark b" />
      <circle cx="0" cy="-58" r="2" fill="#ffe08a" className="spark c" />
      <path d="M0-52c4 16 20 22 20 38A20 20 0 0 1-20-14c0-9 6-12 9-20 3 5 5 8 8 8 3-9 0-17 3-26Z" fill="#ff6b12" className="flame" />
      <path d="M0-30c2 8 10 11 10 19A10 10 0 0 1-10-11c0-5 3-6 5-10 1 3 2 4 4 4 1-4 0-9 1-13Z" fill="#ffc94a" className="flame b" />
      <path d="M-30 6 28-6l3 7-58 12Z" fill="#5b3a22" />
      <path d="M30 6-28-6l-3 7 58 12Z" fill="#7a4d2c" />
      <g fill="#8d99a0">
        <ellipse cx="-38" cy="8" rx="9" ry="6" />
        <ellipse cx="38" cy="9" rx="10" ry="6" />
        <ellipse cx="-2" cy="14" rx="9" ry="5" />
      </g>
    </g>
  );
}

function Lights({ d, n, seed = 0 }: { d: string; n: [number, number][]; seed?: number }) {
  const colors = ["#ffc94a", "#ff6b12", "#fffaf0", "#e58fd0"];
  return (
    <g>
      <path d={d} fill="none" stroke="#14301f" strokeWidth="2" />
      {n.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y + 5} r="9" fill={colors[(i + seed) % 4]} opacity=".3" className="bulb" />
          <circle cx={x} cy={y + 5} r="4.500" fill={colors[(i + seed) % 4]} stroke="#14301f" strokeWidth="1.200" />
        </g>
      ))}
    </g>
  );
}

/** Golden hour on a camping field: the picture at the top of the home page. */
export function HeroArt({ className = "" }: { className?: string }) {
  const stars: [number, number, number][] = [[80, 40, 2], [190, 90, 1.5], [320, 30, 2.2], [450, 70, 1.4], [590, 26, 2], [720, 60, 1.6], [860, 24, 2.2], [1000, 80, 1.5], [1130, 36, 2], [1260, 70, 1.6], [1380, 30, 2.2], [260, 130, 1.3], [660, 120, 1.3], [1190, 128, 1.3]];
  return (
    <svg viewBox="0 0 1440 620" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="hero-sky" x2="0" y2="1">
          <stop stopColor="#0f3247" />
          <stop offset=".34" stopColor="#285a6e" />
          <stop offset=".58" stopColor="#f08a4b" />
          <stop offset=".74" stopColor="#ffc56b" />
          <stop offset="1" stopColor="#ffe9a8" />
        </linearGradient>
        <radialGradient id="hero-sun">
          <stop stopColor="#fff6c9" />
          <stop offset=".55" stopColor="#ffd35c" />
          <stop offset="1" stopColor="#ffd35c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hero-lake" x2="0" y2="1">
          <stop stopColor="#ffb86b" />
          <stop offset="1" stopColor="#2f7f9a" />
        </linearGradient>
      </defs>
      <path d="M0 0h1440v620H0Z" fill="url(#hero-sky)" />
      <g fill="#fff8dc">
        {stars.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} className="star" />
        ))}
      </g>
      <circle cx="1050" cy="392" r="210" fill="url(#hero-sun)" />
      <circle cx="1050" cy="392" r="78" fill="#fff3bf" />
      <g fill="#fff" opacity=".3">
        <path className="cloud" d="M0 210c8-22 44-26 56-8 16-16 50-6 50 14 22 0 30 22 12 28H-6c-22-6-16-30 6-34Z" />
        <path className="cloud b" d="M0 140c6-16 32-18 40-6 12-12 36-4 36 10 16 0 22 16 8 20H-4c-16-4-12-22 4-24Z" />
      </g>
      {/* far land: a polder horizon with a windmill and a church */}
      <path d="M0 404q180-26 360-10t360-6 360 8 360-10v60H0Z" fill="#5f8f86" />
      <g fill="#3f6f6c">
        <g transform="translate(410 0)">
          <path d="M250 392l7-52h18l7 52Z" />
          <path d="M252 340q14-18 28 0Z" />
          <g transform="translate(266 336) rotate(18)" stroke="#3f6f6c" strokeWidth="2" fill="#5f8f86">
            <path d="M0 0h46v8H4Zm0 0v46h-8V4Zm0 0h-46v-8h42Zm0 0v-46h8v42Z" />
          </g>
        </g>
        <path transform="translate(450 0)" d="M470 398v-30h10v-26l7-16 7 16v26h22v30Z" />
        <path d="M560 398q30-34 60 0ZM1010 398q24-26 48 0ZM90 400q26-30 52 0ZM760 398q30-30 60 0Z" />
      </g>
      {/* lake with the sun's reflection */}
      <path d="M0 430h1440v80H0Z" fill="url(#hero-lake)" />
      <path d="M1010 440h80v5h-80Zm-30 16h150v5H980Zm20 18h100v5h-100ZM960 492h180v5H960Z" fill="#fff3bf" opacity=".8" />
      <path d="M120 452h150v4H120Zm330 14h110v4H450Zm-250 20h90v4h-90ZM640 448h70v4h-70Z" fill="#fff" opacity=".45" />
      <g transform="translate(560 452) scale(.8)">
        <path d="M0 0h110l-16 16H18Z" fill="#7a2600" />
        <path d="M0 0h110l-4 5H5Z" fill="#ff8a3c" />
        <path d="M52 0v-58l44 52ZM48-4v-46l-30 46Z" fill="#fffaf0" />
      </g>
      {/* mid hills with pines */}
      <path d="M0 470q140-56 320-28t330-10 300 18 490-30v200H0Z" fill="#2f6f52" />
      {[30, 96, 150, 228, 300, 1120, 1180, 1250, 1320, 1400].map((x, i) => pine(x, 474 - (i % 3) * 6, 0.9 + (i % 4) * 0.14, "#1f5a41", `m${i}`))}
      {/* foreground meadow */}
      <path d="M0 524q200-40 470-18t460 0 510-14v128H0Z" fill="#7fb04a" />
      <path d="M0 566q260-30 560-6t880-10v70H0Z" fill="#5f9a3c" />
      {pine(64, 596, 1.9, "#174a36", "f1")}
      {pine(168, 610, 1.4, "#1f6446", "f2")}
      {pine(1386, 600, 2, "#174a36", "f3")}
      {pine(1290, 612, 1.35, "#1f6446", "f4")}
      {/* string lights between two poles */}
      <path d="M392 560V452M930 552V444" stroke="#4a2f1c" strokeWidth="6" strokeLinecap="round" />
      <Lights d="M392 456Q520 520 660 470T930 448" n={[[440, 478], [492, 492], [546, 494], [600, 486], [652, 470], [706, 456], [760, 452], [816, 452], [872, 452]]} />
      {tent(540, 566, 1.25, "#ff6b12", "#c94a00", "t1")}
      {tent(1000, 560, 0.95, "#7a1f63", "#521243", "t2")}
      {tent(300, 590, 0.8, "#fffaf0", "#e3d2aa", "t3")}
      <Campfire x={770} y={584} k={0.95} />
      {/* camper van */}
      <g transform="translate(1110 548)">
        <path d="M-10 46h170l-10 8H0Z" fill="#0003" />
        <path d="M0 6q0-8 8-8h100q10 0 16 8l18 20q4 4 4 10v8H0Z" fill="#fffaf0" stroke="#14301f" strokeWidth="2.500" />
        <path d="M0 22h146v22H0Z" fill="#2f8fb3" stroke="#14301f" strokeWidth="2.500" />
        <path d="M12 6h30v14H12Zm40 0h30v14H52Zm42 0h18l12 14H94Z" fill="#bfe3f2" stroke="#14301f" strokeWidth="2" />
        <circle cx="34" cy="46" r="11" fill="#14301f" />
        <circle cx="34" cy="46" r="4.500" fill="#e3d2aa" />
        <circle cx="112" cy="46" r="11" fill="#14301f" />
        <circle cx="112" cy="46" r="4.500" fill="#e3d2aa" />
        <path d="M-4-6h60l-6 8H2Z" fill="#ff6b12" stroke="#14301f" strokeWidth="2" />
      </g>
      {/* grass tufts and flowers */}
      <g stroke="#3c6a2c" strokeWidth="3" strokeLinecap="round">
        <path d="M214 604l-5-16M220 604v-20M226 604l6-15M880 606l-5-16M886 606v-20M892 606l6-15M1240 604l-5-14M1246 604v-18M1252 604l6-14" />
      </g>
      <g>
        {[[250, 598], [640, 608], [690, 600], [940, 604], [1060, 610], [450, 610]].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="5" fill={i % 2 ? "#fffaf0" : "#e58fd0"} />
            <circle cx={x} cy={y} r="2" fill="#ffc94a" />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Night on the camping field: the footer. */
export function NightArt({ className = "" }: { className?: string }) {
  const stars: [number, number, number][] = [[60, 30, 2], [150, 80, 1.4], [240, 24, 1.8], [330, 96, 1.3], [420, 44, 2], [520, 78, 1.5], [610, 20, 2.2], [700, 100, 1.3], [790, 50, 1.8], [880, 26, 1.4], [960, 88, 2], [1050, 40, 1.5], [1140, 96, 1.3], [1230, 22, 2.2], [1320, 70, 1.6], [1400, 36, 1.8], [180, 140, 1.2], [560, 138, 1.2], [1010, 146, 1.2]];
  return (
    <svg viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={className}>
      <path d="M0 0h1440v300H0Z" fill="#0f2a3a" />
      <g fill="#fff8dc">
        {stars.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} className="star" />
        ))}
      </g>
      <circle cx="1210" cy="78" r="34" fill="#fff3bf" />
      <circle cx="1196" cy="70" r="30" fill="#0f2a3a" />
      <path d="M0 220q200-46 420-22t420-6 600-18v126H0Z" fill="#12382d" />
      {[40, 110, 190, 1250, 1330, 1410].map((x, i) => pine(x, 232 - (i % 2) * 8, 1.1 + (i % 3) * 0.2, "#0c2a21", i))}
      <path d="M0 262q300-30 700-10t740-12v60H0Z" fill="#0c2a21" />
      <g transform="translate(470 266)">
        <path d="M0-58-58 2H50Z" fill="#ffb347" />
        <path d="M0-58 32-50 88 2H50Z" fill="#c9742a" />
        <path d="M0-58-18 2h30Z" fill="#fff3bf" className="bulb" />
      </g>
      <g transform="translate(930 262) scale(.8)">
        <path d="M0-58-58 2H50Z" fill="#b0568f" />
        <path d="M0-58 32-50 88 2H50Z" fill="#7a1f63" />
        <path d="M0-58-18 2h30Z" fill="#ffd9f3" className="bulb" />
      </g>
      <Campfire x={700} y={276} k={0.8} />
    </svg>
  );
}

/** A small tent with a "nothing here yet" feel, for empty sections. */
export function EmptyTent({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true" className={className}>
      <ellipse cx="80" cy="96" rx="70" ry="9" fill="#e3d2aa" />
      <path d="M80 20 22 94h116Z" fill="#ff6b12" stroke="#14301f" strokeWidth="3" strokeLinejoin="round" />
      <path d="M80 20 56 94h48Z" fill="#fffaf0" stroke="#14301f" strokeWidth="3" strokeLinejoin="round" />
      <path d="M80 46 66 94h28Z" fill="#14301f" />
      <path d="M80 20V6" stroke="#14301f" strokeWidth="3" strokeLinecap="round" />
      <path d="M80 6l18 6-18 6Z" fill="#ffc94a" stroke="#14301f" strokeWidth="2" strokeLinejoin="round" className="sway" />
      <path d="M22 94 8 100M138 94l14 6" stroke="#14301f" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
