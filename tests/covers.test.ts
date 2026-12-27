import { describe, expect, test } from "bun:test";
import { createCoverQueue } from "../src/lib/covers";

function setup(max = 2, maxScrolling = 1) {
  let time = 0;
  const timers: Array<{ at: number; fn: () => void }> = [];
  const started: string[] = [];
  const q = createCoverQueue<string>((i) => started.push(i), {
    max,
    maxScrolling,
    quietMs: 300,
    now: () => time,
    later: (fn, ms) => timers.push({ at: time + ms, fn }),
  });
  const advance = (ms: number) => {
    time += ms;
    for (const t of timers.splice(0)) t.at <= time ? t.fn() : timers.push(t);
  };
  const add = (...items: string[]) => items.forEach((i) => q.add(i));
  return { q, add, started, advance };
}

describe("черга обкладинок", () => {
  test("фон не вантажить більше за ліміт і йде по порядку", () => {
    const { q, add, started } = setup();
    add("a", "b", "c");
    expect(started).toEqual(["a", "b"]);
    q.done("a");
    expect(started).toEqual(["a", "b", "c"]);
  });

  test("те, що на екрані, вантажиться негайно — навіть під час гортання й понад ліміт", () => {
    const { q, add, started } = setup();
    q.scrolling();
    add("a", "b", "c", "d");
    expect(started).toEqual(["a"]);
    q.urgent("d");
    q.urgent("c");
    expect(started).toEqual(["a", "d", "c"]);
  });

  test("під час гортання фон лише сповільнюється, а потім сам набирає швидкість", () => {
    const { q, add, started, advance } = setup();
    q.scrolling();
    add("a", "b", "c", "d");
    expect(started).toEqual(["a"]);
    q.done("a");
    expect(started).toEqual(["a", "b"]);
    advance(300);
    expect(started).toEqual(["a", "b", "c"]);
  });

  test("термінове для вже початої чи прибраної картки нічого не робить", () => {
    const { q, add, started } = setup(1);
    add("a", "b");
    q.urgent("a");
    q.remove("b");
    q.urgent("b");
    expect(started).toEqual(["a"]);
  });

  test("картка, що зникла, звільняє місце", () => {
    const { q, add, started } = setup(1);
    add("a", "b", "c");
    q.remove("b");
    q.remove("a");
    expect(started).toEqual(["a", "c"]);
  });
});
