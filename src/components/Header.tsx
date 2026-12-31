import { Suspense } from "react";
import Link from "next/link";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Logo } from "./Icons";
import { LangToggle } from "./LangToggle";

export function Header({ locale, nav }: { locale: Locale; nav: Dictionary["nav"] }) {
  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:bg-paper focus:px-3 focus:py-2">
        {nav.skip}
      </a>
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link href={localePath(locale, "/")} className="pop -rotate-1 rounded-2xl bg-paper px-3 py-1.5" aria-label="FunCampings">
          <Logo />
        </Link>
        <div className="pop rounded-full bg-paper p-0.5">
          {/* The toggle reads the current address, which is only known per request. */}
          <Suspense fallback={<span className="block h-9 w-28" />}>
            <LangToggle locale={locale} label={nav.language} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
