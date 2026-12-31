import assert from "node:assert/strict";
import { test } from "node:test";
import { normaliseUrl, parseLinks } from "./links";

test("normaliseUrl drops tracking parameters and fragments", () => {
  assert.equal(normaliseUrl("https://x.nl/a?utm_source=fb&id=3#top"), "https://x.nl/a?id=3");
});

test("parseLinks reads the final list of a search run", () => {
  const text = `Ik vond deze pagina's:
https://www.rollerdisco.nl/agenda | event | wekelijkse disco
- https://skateshop.nl/rollerskates. | place | winkel
https://www.rollerdisco.nl/agenda | event | dubbel
Geen link hier.`;
  assert.deepEqual(
    parseLinks(text).map((l) => [l.url, l.kind]),
    [
      ["https://www.rollerdisco.nl/agenda", "event"],
      ["https://skateshop.nl/rollerskates", "place"],
    ],
  );
});
