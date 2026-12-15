import { describe, expect, test } from "bun:test";
import { contextFrom, kindOf, labelOf, pickOfDay, rankHero, yearOf } from "../src/lib/hero";
import type { MediaCard } from "../src/lib/sources/types";

let n = 0;
function card(p: Partial<MediaCard> & { title: string }): MediaCard {
  n++;
  return {
    id: String(n),
    url: `https://eneyida.tv/${n}-x.html`,
    poster: "https://img/p.jpg",
    entityType: "Фільм",
    miscInfo: "",
    altUrls: [],
    source: "eneyida",
    ...p,
  };
}

const ctx = (over: Partial<ReturnType<typeof contextFrom>> = {}) => ({ ...contextFrom([], new Date(2026, 11, 15)), ...over });

describe("банер головної", () => {
  test("рейтинг важить більше за те, що тайтл першим додано на сайт", () => {
    const fresh = [card({ title: "Свіже без рейтингу", miscInfo: "2026" }), card({ title: "Сильне", miscInfo: "2026", rating: "8.4" })];
    expect(rankHero(fresh, [], ctx())[0].card.title).toBe("Сильне");
  });

  test("без постера й уже переглянуте відкидаються", () => {
    const seen = card({ title: "Дивився", rating: "9.5" });
    const fresh = [card({ title: "Без постера", rating: "9.9", poster: "" }), seen, card({ title: "Решта", rating: "6" })];
    const ranked = rankHero(fresh, [], ctx({ seen: new Set([seen.url]) }));
    expect(ranked.map((s) => s.card.title)).toEqual(["Решта"]);
  });

  test("переглянуте на іншому сайті теж відкидається (через altUrls)", () => {
    const c = card({ title: "Тайтл", rating: "9", altUrls: ["https://uakino.best/1-x.html"] });
    expect(rankHero([c], [], ctx({ seen: new Set(["https://uakino.best/1-x.html"]) }))).toEqual([]);
  });

  test("тайтл і в новинках, і в популярному — вище й з підписом «Популярне»", () => {
    const both = card({ title: "Обидва", rating: "7", miscInfo: "2026" });
    const onlyNew = card({ title: "Лише нове", rating: "7.5", miscInfo: "2026" });
    const ranked = rankHero([onlyNew, both], [both], ctx());
    expect(ranked[0].card.title).toBe("Обидва");
    expect(labelOf(ranked[0])).toBe("Популярне");
    expect(labelOf(ranked[1])).toBe("Новинка");
  });

  test("смак за типом: хто дивиться серіали, тому серіал і «Для вас»", () => {
    const history = [1, 2, 3].map((i) => ({ url: `https://h/${i}`, entityType: "Серіал" }));
    const c = { ...contextFrom(history, new Date(2026, 11, 15)) };
    const ranked = rankHero(
      [card({ title: "Фільм", rating: "7.5" }), card({ title: "Серіал", rating: "7.4", entityType: "Серіал" })],
      [],
      c,
    );
    expect(ranked[0].card.title).toBe("Серіал");
    expect(labelOf(ranked[0])).toBe("Для вас");
  });

  test("щоденна ротація по п'ятірці найкращих", () => {
    const list = ["a", "b", "c", "d", "e", "f", "g"];
    expect([0, 1, 4, 5].map((d) => pickOfDay(list, d))).toEqual(["a", "b", "e", "a"]);
    expect(pickOfDay([], 3)).toBeUndefined();
  });

  test("тип і рік з картки", () => {
    expect(kindOf("Аніме")).toBe("anime");
    expect(kindOf("Мультсеріал")).toBe("cartoons");
    expect(kindOf("Серіал")).toBe("series");
    expect(kindOf(undefined)).toBe("films");
    expect(yearOf({ title: "X", miscInfo: "2024 • Драма" })).toBe(2024);
    expect(yearOf({ title: "X", miscInfo: "" })).toBeNaN();
  });
});

describe("опис банера з TMDB", () => {
  test("опис приходить тим самим запитом, що й кадр", async () => {
    const { resolveTmdbMatch, setTmdbApiKey } = await import("../src/lib/sources/tmdb");
    const { setHttpTransport } = await import("../src/lib/net/http");
    setTmdbApiKey("test-key");
    let calls = 0;
    setHttpTransport(async (url) => {
      calls++;
      const body = {
        results: [
          { id: 153312, name: "Король Талси", first_air_date: "2022-11-13", backdrop_path: "/k.jpg", vote_count: 900, popularity: 80, overview: " Мафіозі з Нью-Йорка після в'язниці засилають до Оклахоми. " },
        ],
      };
      return { status: 200, ok: true, url, text: JSON.stringify(body) };
    });
    const m = await resolveTmdbMatch("Король Талси", undefined, "2022", "tv");
    setTmdbApiKey(null);
    const { restoreDirect } = await import("./sources/mock-net");
    restoreDirect();
    expect(calls).toBe(1);
    expect(m?.backdropUrl).toContain("/k.jpg");
    expect(m?.overview).toBe("Мафіозі з Нью-Йорка після в'язниці засилають до Оклахоми.");
  });
});
