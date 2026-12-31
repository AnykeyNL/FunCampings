import assert from "node:assert/strict";
import { test } from "node:test";
import { findLinks, fromHtml, isPublicIp, networkError, readLinkedPages } from "./fetch-page";

test("isPublicIp blocks internal ranges", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.1.1", "172.20.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1", "0.0.0.0"]) {
    assert.equal(isPublicIp(ip), false, ip);
  }
  for (const ip of ["93.184.216.34", "2a00:1450:400e::200e", "172.32.0.1"]) assert.equal(isPublicIp(ip), true, ip);
});

test("fromHtml keeps text, meta and JSON-LD, drops scripts", () => {
  const page = fromHtml(
    "https://x.nl",
    `<html><head><title>Rollerdisco &amp; meer</title><meta property="og:image" content="https://x.nl/a.jpg">
     <script type="application/ld+json">{"@type":"Event","name":"Disco"}</script><script>var secret=1</script></head>
     <body><h1>Rollerdisco</h1><p>Vrijdag 20:00&nbsp;uur</p><style>.a{}</style></body></html>`,
  );
  assert.equal(page.title, "Rollerdisco & meer");
  assert.equal(page.meta["og:image"], "https://x.nl/a.jpg");
  assert.deepEqual(page.jsonLd, ['{"@type":"Event","name":"Disco"}']);
  assert.match(page.text, /Rollerdisco\nVrijdag 20:00 uur/);
  assert.doesNotMatch(page.text, /secret/);
});

test("fromHtml finds content images, skips logos and tiny ones", () => {
  const page = fromHtml(
    "https://x.nl/events/disco",
    `<meta property="og:image" content="/img/hero.jpg"><img src="/logo.png"><img src="/a.jpg" width="50">
     <img srcset="/b-400.jpg 400w, /b-1200.jpg 1200w" alt="Disco"><img data-src="https://cdn.x.nl/c.webp">`,
  );
  assert.deepEqual(page.images.map((i) => i.url), ["https://x.nl/img/hero.jpg", "https://x.nl/b-1200.jpg", "https://cdn.x.nl/c.webp"]);
});

test("srcset URLs with commas (Wix) stay whole and become the original image", () => {
  const thumb = "https://static.wixstatic.com/media/5ab8a5_969~mv2.png/v1/fill/w_427,h_639,al_c,q_85,enc_avif,quality_auto/MAKE%20ROOM.png";
  const page = fromHtml("https://www.headoverwheels.nl/x", `<img src="${thumb}" srcset="${thumb} 1x, ${thumb.replace("w_427,h_639", "w_854,h_1278")} 2x" alt="poster">`);
  assert.deepEqual(page.images.map((i) => i.url), ["https://static.wixstatic.com/media/5ab8a5_969~mv2.png"]);
});

test("findLinks lists ticket and location links first and skips social media", () => {
  const html = `<a href="/over">Over ons</a><a href="/tickets">Koop <b>tickets</b></a><a href="https://www.facebook.com/x">FB</a>
    <a href="mailto:a@b.nl">mail</a><a href="#top">top</a><a href="https://maps.google.com/?q=Rolweg+12">Route</a><a href="/tickets">dubbel</a><a href="/flyer.pdf">flyer</a>`;
  const links = findLinks("https://skate.example/event", html);
  assert.deepEqual(links, [
    { url: "https://skate.example/tickets", text: "Koop tickets" },
    { url: "https://maps.google.com/?q=Rolweg+12", text: "Route" },
    { url: "https://skate.example/over", text: "Over ons" },
  ]);
});

test("readLinkedPages reads at most 3 chosen links and skips failures", async () => {
  const html = ["/tickets", "/locatie", "/contact", "/prijzen", "/kapot"].map((h) => `<a href="${h}">${h.slice(1)}</a>`).join("");
  const page = fromHtml("https://skate.example/event", html);
  const asked: string[] = [];
  const fetcher = async (url: string) => {
    asked.push(url);
    if (url.endsWith("/kapot")) throw new Error("404");
    return fromHtml(url, `<title>${url.split("/").pop()}</title><p>Entree 12,50</p>`);
  };
  const idx = (path: string) => page.links.findIndex((l) => l.url.endsWith(path));
  const out = await readLinkedPages(page, [idx("/kapot"), idx("/tickets"), idx("/tickets"), 99, -1, idx("/locatie"), idx("/prijzen")], fetcher);
  assert.equal(asked.length, 3);
  assert.equal(out.length, 2);
  assert.match(out[0], /^--- Pagina https:\/\/skate\.example\/tickets \(tickets\) ---\n.*Entree 12,50/);
});

test("networkError explains the cause of 'fetch failed'", () => {
  const err = (code: string) => Object.assign(new TypeError("fetch failed"), { cause: { code } });
  assert.match(networkError(err("UNABLE_TO_VERIFY_LEAF_SIGNATURE"), "De afbeelding", " Upload."), /beveiligingscertificaat .* Upload\.$/);
  assert.match(networkError(err("ECONNRESET"), "De website"), /verbrak de verbinding \(ECONNRESET\)/);
  assert.equal(networkError(new TypeError("fetch failed"), "De website"), "De website kon niet worden opgehaald.");
});
