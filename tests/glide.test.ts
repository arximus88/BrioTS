import { expect, test } from "bun:test";
import { approach } from "../src/lib/nav/glide";

test("рух до цілі монотонний і закінчується точно на ній", () => {
  let pos = 0;
  let frames = 0;
  while (pos !== 500 && frames < 100) {
    const next = approach(pos, 500, 16);
    expect(next).toBeGreaterThan(pos);
    expect(next).toBeLessThanOrEqual(500);
    pos = next;
    frames++;
  }
  expect(pos).toBe(500);
  expect(frames).toBeLessThan(40);
});

test("ціль відсувається на ходу — позиція не відкочується", () => {
  let pos = 0;
  for (let i = 0; i < 60; i++) {
    const next = approach(pos, 500 + Math.floor(i / 6) * 500, i % 7 ? 16 : 400);
    expect(next).toBeGreaterThan(pos);
    pos = next;
  }
});
