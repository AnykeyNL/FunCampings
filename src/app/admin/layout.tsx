import type { Metadata } from "next";
import "@fontsource-variable/overpass";
import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource/caveat-brush";
import "../globals.css";

export const metadata: Metadata = { title: "FunCampings beheer", robots: { index: false, follow: false } };

// Admin pages depend on the login cookie, so they render per request.
export const instant = false;

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" className="antialiased">
      <body className="min-h-dvh text-[16px]">{children}</body>
    </html>
  );
}
