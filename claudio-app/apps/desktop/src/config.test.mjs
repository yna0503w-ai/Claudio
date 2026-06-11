import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WEB_URL, resolveWebUrl } from "./config.mjs";

test("uses the default Vite URL when CLAUDIO_WEB_URL is missing", () => {
  assert.equal(DEFAULT_WEB_URL, "http://localhost:5174");
  assert.equal(resolveWebUrl({}), "http://localhost:5174/");
});

test("uses a valid custom CLAUDIO_WEB_URL", () => {
  assert.equal(resolveWebUrl({ CLAUDIO_WEB_URL: "http://127.0.0.1:6000/player" }), "http://127.0.0.1:6000/player");
});

test("falls back to the default Vite URL when CLAUDIO_WEB_URL is invalid", () => {
  assert.equal(resolveWebUrl({ CLAUDIO_WEB_URL: "not a url" }), "http://localhost:5174/");
});
