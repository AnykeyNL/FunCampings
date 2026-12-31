import type { Dictionary } from "@/lib/i18n/dictionaries";
import { NightArt } from "./Art";
import { Logo, Wave } from "./Icons";

export function Footer({ text }: { text: Dictionary["footer"] }) {
  return (
    <footer className="mt-16 text-cream">
      <Wave fill="var(--color-night)" className="mb-[-1px]" />
      <div className="bg-night">
      <div className="mx-auto grid max-w-[1500px] gap-4 px-5 pt-4 md:grid-cols-[auto_1fr] md:items-end md:gap-10 md:px-8">
        <div className="w-fit rotate-1 rounded-2xl bg-paper px-3 py-1.5 text-ink">
          <Logo />
        </div>
        <div className="max-w-2xl">
          <p className="script text-3xl text-sun">{text.tagline}</p>
          <p className="mt-2 text-sm text-cream/80">
            {text.disclaimer} {text.data}
          </p>
        </div>
      </div>
      <NightArt className="mt-6 block h-[200px] w-full md:h-[260px]" />
      </div>
    </footer>
  );
}
