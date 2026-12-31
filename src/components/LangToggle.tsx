"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { localePath, locales, stripLocale, type Locale } from "@/lib/i18n/config";

export function LangToggle({ locale, label }: { locale: Locale; label: string }) {
  const path = stripLocale(usePathname() ?? "/");
  return (
    <nav aria-label={label} className="flex rounded-full bg-transparent p-[3px] text-[13px] font-bold">
      {locales.map((l) => (
        <Link
          key={l}
          href={localePath(l, path)}
          hrefLang={l}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          className={`flex min-h-[38px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 uppercase ${
            l === locale ? "bg-ink text-cream" : "text-ink"
          }`}
        >
          <Flag locale={l} />
          {l}
        </Link>
      ))}
    </nav>
  );
}

/** Drawn as SVG because Windows shows flag emoji as plain letters. */
function Flag({ locale }: { locale: Locale }) {
  const id = useId();
  const common = { width: 18, height: 12, "aria-hidden": true, className: "shrink-0 rounded-[2px] ring-1 ring-black/10" } as const;
  if (locale === "nl") {
    return (
      <svg {...common} viewBox="0 0 9 6" preserveAspectRatio="none">
        <rect width="9" height="2" fill="#AE1C28" />
        <rect y="2" width="9" height="2" fill="#fff" />
        <rect y="4" width="9" height="2" fill="#21468B" />
      </svg>
    );
  }
  // Union Jack
  return (
    <svg {...common} viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice">
      <clipPath id={`${id}t`}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}t)`} stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}
