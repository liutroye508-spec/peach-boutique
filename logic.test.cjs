const { test } = require("node:test");
const assert = require("node:assert/strict");
const { valid, code, decodeLook, musicUrl } = require("./logic.js");
test("all 256 outfit IDs are unique and reversible", () => {
  const seen = new Set();
  for (let id = 0; id < 256; id++) {
    const look = decodeLook(id);
    assert.ok(valid(look));
    assert.equal(code(look), id);
    seen.add(look.join("-"));
  }
  assert.equal(seen.size, 256);
  assert.deepEqual(decodeLook(256), decodeLook(0));
});
test("invalid saved looks are rejected", () => {
  for (const bad of [
    null,
    {},
    [],
    [1, 2, 3],
    [0, 0, -1, 3],
    [0, 1, 2, 4],
    [0, 0, 2.5, 1],
    ["1", 0, 0, 1],
  ])
    assert.equal(valid(bad), false);
});
test("music links are normalized without opening a network connection", () => {
  assert.equal(musicUrl("分享 http://y.qq.com/example。"), "https://y.qq.com/example");
  for (const url of [
    "https://y.qq.com.example.org/a",
    "https://example.org/",
    "javascript:void(0)",
    "https://user@y.qq.com/",
    null,
  ])
    assert.equal(musicUrl(url), "");
});
