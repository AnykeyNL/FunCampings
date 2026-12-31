import type { Metadata, Viewport } from "next";
import "@fontsource-variable/overpass";
import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource/caveat-brush";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { localePath, locales, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { siteUrl } from "@/lib/site";
import "../globals.css";

export const viewport: Viewport = { themeColor: "#0f3247", width: "device-width", initialScale: 1 };

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: dict.meta.title, template: "%s · FunCampings" },
    description: dict.meta.description,
    alternates: { canonical: localePath(lang as Locale, "/"), languages: { nl: "/", en: "/en" } },
    openGraph: { siteName: "FunCampings", type: "website", locale: lang === "en" ? "en_GB" : "nl_NL" },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const locale = lang as Locale;
  return (
    <html lang={locale} className="antialiased">
      <body className="min-h-dvh">
        <Header locale={locale} nav={dict.nav} />
        <main id="main">{children}</main>
        <Footer text={dict.footer} />
      </body>
    </html>
  );
}
