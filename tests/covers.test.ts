import { describe, expect, test } from "bun:test";
import { createCoverQueue } from "../src/lib/covers";

function setup(max = 2, visible?: (i: string) => boolean) {
  let time = 0;
  const timers: Array<{ at: number; fn: () => void }> = [];
  const started: string[] = [];
  const q = createCoverQueue<string>((i) => started.push(i), {
    max,
    quietMs: 300,
    visible,
    now: () => time,
    later: (fn, ms) => timers.push({ at: time + ms, fn }),
  });
  const advance = (ms: number) => {
    time += ms;
    for (const t of timers.splice(0)) t.at <= time ? t.fn() : timers.push(t);
  };
  return { q, started, advance };
}

describe("черга обкладинок", () => {
  test("не вантажить більше за ліміт", () => {
    const { q, started } = setup();
    q.add(["a", "b", "c"]);
    expect(started).toEqual(["a", "b"]);
    q.done("a");
    expect(started).toEqual(["a", "b", "c"]);
  });

  test("поки гортають, нових не починає, а потім продовжує сама", () => {
    const { q, started, advance } = setup();
    q.hold();
    q.add(["a"]);
    advance(200);
    q.hold();
    advance(200);
    expect(started).toEqual([]);
    advance(100);
    expect(started).toEqual(["a"]);
  });

  test("нова полиця йде перед старою", () => {
    const { q, started } = setup(1);
    q.add(["a", "b"]);
    q.add(["x", "y"]);
    for (const i of ["a", "x", "y"]) q.done(i);
    expect(started).toEqual(["a", "x", "y", "b"]);
  });

  test("після гортання першими йдуть видимі", () => {
    const { q, started, advance } = setup(1, (i) => i === "c");
    q.hold();
    q.add(["a", "b", "c"]);
    advance(300);
    q.done("c");
    expect(started).toEqual(["c", "a"]);
  });

  test("картка, що зникла, звільняє місце", () => {
    const { q, started } = setup(1);
    q.add(["a", "b", "c"]);
    q.remove("b");
    q.remove("a");
    expect(started).toEqual(["a", "c"]);
  });
});
