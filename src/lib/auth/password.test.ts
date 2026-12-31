import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePassword, hashPassword, verifyPassword } from "./password";

test("hash and verify", async () => {
  const h = await hashPassword("correct horse battery");
  assert.match(h, /^scrypt\$/);
  assert.equal(await verifyPassword("correct horse battery", h), true);
  assert.equal(await verifyPassword("wrong", h), false);
  assert.equal(await verifyPassword("x", null), false);
});

test("generated passwords look right", () => {
  assert.match(generatePassword(), /^[A-Za-z2-9]{5}(-[A-Za-z2-9]{5}){3}$/);
});
