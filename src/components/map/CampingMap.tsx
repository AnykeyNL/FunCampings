"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { AgePolicy } from "@/lib/amenities";
import { pinSvg } from "../Icons";

export type MapPin = { slug: string; name: string; town: string; age: AgePolicy; lat: number; lng: number };

const NL: [[number, number], [number, number]] = [[50.76, 3.4], [53.5, 7.2]];
// [name, lat, lng, small?] — small towns only show when zoomed in
const TOWNS: [string, number, number, number?][] = [["Amsterdam", 52.372, 4.89], ["Rotterdam", 51.92, 4.48], ["Den Haag", 52.075, 4.3], ["Utrecht", 52.09, 5.12], ["Eindhoven", 51.44, 5.475], ["Groningen", 53.219, 6.566], ["Maastricht", 50.85, 5.69], ["Zwolle", 52.512, 6.094], ["Leeuwarden", 53.2, 5.79], ["Arnhem", 51.985, 5.9], ["Middelburg", 51.5, 3.61], ["Breda", 51.587, 4.776], ["Assen", 52.995, 6.56, 1], ["Enschede", 52.22, 6.89, 1], ["Den Bosch", 51.69, 5.303, 1], ["Tilburg", 51.56, 5.09, 1], ["Nijmegen", 51.843, 5.853, 1], ["Apeldoorn", 52.21, 5.97, 1], ["Alkmaar", 52.632, 4.75, 1], ["Den Helder", 52.955, 4.76, 1], ["Lelystad", 52.51, 5.47, 1], ["Emmen", 52.785, 6.9, 1], ["Venlo", 51.37, 6.17, 1], ["Deventer", 52.255, 6.18, 1], ["Hoorn", 52.645, 5.06, 1], ["Amersfoort", 52.155, 5.39, 1], ["Leiden", 52.16, 4.49, 1], ["Winterswijk", 51.97, 6.72, 1], ["Goes", 51.504, 3.889, 1]];
const SEAS: [string, number, number][] = [["Noordzee", 52.6, 3.7], ["Waddenzee", 53.46, 5.75]];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The drawn map of the Netherlands with a tent pin per camping. It uses the site's own
 * map data (public/map/nl.json), so nothing is loaded from other websites.
 *  - visible: slugs to show in full colour (others fade); null shows all
 *  - active: the highlighted pin
 *  - focus: centre on this point instead of the whole country (camping page)
 */
export function CampingMap({
  pins,
  visible = null,
  active = null,
  onSelect,
  focus,
  labels,
  className = "",
}: {
  pins: MapPin[];
  visible?: string[] | null;
  active?: string | null;
  onSelect?: (slug: string) => void;
  focus?: { lat: number; lng: number; zoom: number };
  labels: { mapLabel: string; wholeMap: string; mapError: string };
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const marks = useRef<Record<string, Leaflet.Marker>>({});
  const select = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    select.current = onSelect;
  });

  useEffect(() => {
    let gone = false;
    let observer: ResizeObserver | null = null;
    (async () => {
      const [{ default: L }, data] = await Promise.all([import("leaflet"), fetch("/map/nl.json").then((r) => (r.ok ? r.json() : Promise.reject()))]);
      if (gone || !el.current) return;
      const small = window.innerWidth <= 700;
      const m = L.map(el.current, { zoomSnap: 0.25, minZoom: 6, maxZoom: 12, maxBounds: [[49.8, 1.4], [54.5, 9]], zoomControl: false, renderer: L.svg({ padding: 0.6 }) });
      map.current = m;
      const home = () => m.fitBounds(NL, { animate: false });
      if (focus) m.setView([focus.lat, focus.lng], focus.zoom, { animate: false });
      else home();
      const layer = (k: string, cl: string) => L.geoJSON(data[k], { interactive: false, style: { className: cl }, smoothFactor: 0.6 } as Leaflet.GeoJSONOptions).addTo(m);
      layer("near", "near");
      layer("land", "coastline");
      layer("land", "land");
      layer("roads", "road");
      layer("rivers", "riv");
      layer("prov", "prov");
      L.control.zoom({ position: "topright" }).addTo(m);
      const Home = L.Control.extend({
        onAdd() {
          const d = L.DomUtil.create("div", "leaflet-bar");
          const a = L.DomUtil.create("a", "fc-home", d);
          a.href = "#";
          a.setAttribute("role", "button");
          a.textContent = labels.wholeMap;
          d.onclick = (e) => {
            e.preventDefault();
            home();
          };
          L.DomEvent.disableClickPropagation(d);
          return d;
        },
      });
      new Home({ position: small ? "bottomleft" : "topright" }).addTo(m);
      m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution("© CBS/PDOK, Natural Earth");
      const text = (name: string, lat: number, lng: number, cls: string) =>
        L.marker([lat, lng], { interactive: false, keyboard: false, zIndexOffset: -9999, icon: L.divIcon({ className: cls, iconSize: [0, 0], html: `<span>${name}</span>` }) }).addTo(m);
      TOWNS.forEach(([n, la, lo, s]) => text(n, la, lo, "town" + (s ? " s" : "")));
      SEAS.forEach(([n, la, lo]) => text(n, la, lo, "sea-label"));
      const size: [number, number] = small ? [26, 33] : [30, 38];
      for (const p of pins) {
        const mk = L.marker([p.lat, p.lng], {
          alt: p.name,
          title: "",
          icon: L.divIcon({ className: "pin", iconSize: size, iconAnchor: [size[0] / 2, size[1] - 1], html: pinSvg(p.age) + `<b>${esc(p.name)}</b>` }),
        })
          .on("click", () => select.current?.(p.slug))
          .on("keypress", (e) => {
            if ((e as Leaflet.LeafletKeyboardEvent).originalEvent.key === "Enter") select.current?.(p.slug);
          })
          .addTo(m);
        mk.getElement()?.setAttribute("aria-label", `${p.name}, ${p.town}`);
        marks.current[p.slug] = mk;
      }
      const zoomed = () => {
        const k = m.getZoom();
        el.current?.classList.toggle("mid", k >= 8.25);
        el.current?.classList.toggle("close", k >= 10.5);
      };
      m.on("zoomend", zoomed);
      zoomed();
      // Until the visitor moves the map, keep the whole country in view while the page settles.
      let moved = false;
      m.once("mousedown touchstart wheel", () => (moved = true));
      el.current.addEventListener("pointerdown", () => (moved = true), { once: true });
      observer = new ResizeObserver(() => {
        m.invalidateSize({ animate: false });
        if (!moved && !focus) home();
      });
      observer.observe(el.current);
      setReady(true);
    })().catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      observer?.disconnect();
      map.current?.remove();
      map.current = null;
      marks.current = {};
    };
    // The map is built once; later changes arrive through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleKey = visible ? visible.join("|") : "*";
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    const show = visible ? new Set(visible) : null;
    for (const [slug, mk] of Object.entries(marks.current)) {
      const e = mk.getElement();
      const on = !show || show.has(slug);
      e?.classList.toggle("dim", !on);
      e?.setAttribute("tabindex", on ? "0" : "-1");
      mk.setZIndexOffset(on ? 0 : -500);
    }
    if (focus) return;
    const shown = pins.filter((p) => !show || show.has(p.slug));
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!show || shown.length === 0 || shown.length === pins.length) m.fitBounds(NL, { animate: !calm });
    else m.fitBounds(shown.map((p) => [p.lat, p.lng] as [number, number]), { padding: [60, 60], maxZoom: 10, animate: !calm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, visibleKey]);

  useEffect(() => {
    if (!ready) return;
    for (const [slug, mk] of Object.entries(marks.current)) mk.getElement()?.classList.toggle("on", slug === active);
  }, [ready, active]);

  if (failed) return <p className={`grid place-items-center bg-sea p-6 text-center font-bold text-white ${className}`}>{labels.mapError}</p>;
  return <div ref={el} role="region" aria-label={labels.mapLabel} className={`fc-map ${className}`} />;
}
