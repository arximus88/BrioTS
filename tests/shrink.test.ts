import { expect, test } from "bun:test";
import { needsShrink, shrink } from "../src/lib/shrink";

test("зменшуємо лише сайти з великими оригіналами", () => {
  expect(needsShrink("https://uaserial.top/images/serials/67/a.webp")).toBe(true);
  expect(needsShrink("https://uafix.net/uploads/a.jpg")).toBe(true);
  expect(needsShrink("https://image.tmdb.org/t/p/w780/a.jpg")).toBe(false);
  expect(needsShrink("https://uakino.best/a.jpg")).toBe(false);
  expect(needsShrink("")).toBe(false);
});

test("не вдалося завантажити — лишається оригінал", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (() => Promise.reject(new TypeError("offline"))) as unknown as typeof fetch;
  try {
    const url = "https://uaserial.top/images/none.webp";
    expect(await shrink(url, 272)).toBe(url);
  } finally {
    globalThis.fetch = real;
  }
});
