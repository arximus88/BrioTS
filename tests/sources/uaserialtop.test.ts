import "./happydom-compat";
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  buildUaserialtopCatalogUrls,
  buildUaserialtopSearchUrl,
  parseUaserialtopCards,
  parseUaserialtopPage,
  parseUaserialtopSerialData,
  parseUaserialtopVoices,
  uaserialtop,
  voiceId,
} from "../../src/lib/sources/uaserialtop";
import { deduplicateCards } from "../../src/lib/sources/dedup";
import { mockRoutes, restoreDirect } from "./mock-net";

const fx = (p: string) => readFileSync(new URL(`../fixtures/uaserialtop/${p}`, import.meta.url), "utf8");
const LIVE = process.env.RDX_LIVE === "1";
const SILO = "https://uaserial.top/silo/season-1";
const FILM = "https://uaserial.top/movie-insidious";

describe("uaserialtop — картки", () => {
  test("пошук: сезони одного серіалу — одна картка на найменший сезон", () => {
    const cards = parseUaserialtopCards(fx("search.html"));
    const silo = cards.filter((c) => c.id === "silo");
    expect(silo).toHaveLength(1);
    expect(silo[0].url).toBe(SILO);
    expect(silo[0].title).toBe("Таємниця бункера");
    expect(silo[0].entityType).toBe("Серіал");
    expect(silo[0].poster).toStartWith("https://uaserial.top/images/");
    expect(silo[0].miscInfo).toContain("2023");
    expect(silo[0].source).toBe("uaserialtop");
  });

  test("каталог: 24 справжні картки без скелетонів, фільми — з типом «Фільм»", () => {
    const cards = parseUaserialtopCards(fx("catalog-films.html"));
    expect(cards).toHaveLength(24);
    expect(cards.every((c) => c.url.startsWith("https://uaserial.top/") && c.title)).toBe(true);
    expect(cards.filter((c) => c.entityType === "Фільм").length).toBeGreaterThan(20);
  });

  test("dedup не зливає різні фільми одного року й жанру", () => {
    // Раніше miscInfo мав жанр, і «2026 • документальний» зводив різні фільми в одну картку (24 → 15).
    const cards = parseUaserialtopCards(fx("catalog-films.html"));
    expect(deduplicateCards(cards)).toHaveLength(cards.length);
  });

  test("URL пошуку й каталогу", () => {
    expect(buildUaserialtopSearchUrl(" Бункер ")).toBe("https://uaserial.top/search?query=%D0%91%D1%83%D0%BD%D0%BA%D0%B5%D1%80");
    expect(buildUaserialtopCatalogUrls("films")).toEqual(["https://uaserial.top/movie"]);
    expect(buildUaserialtopCatalogUrls("series", 3, "popular")).toEqual(["https://uaserial.top/serial/3?priority=popular"]);
    expect(buildUaserialtopCatalogUrls("cartoons")).toEqual([
      "https://uaserial.top/cartoon-movie",
      "https://uaserial.top/cartoon-series",
    ]);
  });
});

describe("uaserialtop — сторінка й плеєр", () => {
  test("сторінка сезону: назви, опис, жанри, сезони, серії", () => {
    const p = parseUaserialtopPage(fx("series.html"), SILO);
    expect(p.title).toBe("Таємниця бункера");
    expect(p.origTitle).toBe("Silo");
    expect(p.imdbRating).toBe("8.1");
    expect(p.description.length).toBeGreaterThan(40);
    expect(p.description).not.toContain("uaserial.top");
    expect(p.infoTable.find(([k]) => k === "Жанр")?.[1]).toBe("драма, фантастика");
    expect([...p.seasonPaths]).toEqual([
      [1, "/silo/season-1"],
      [2, "/silo/season-2"],
      [3, "/silo/season-3"],
    ]);
    expect(p.episodes).toHaveLength(10);
    expect(p.episodes[0]).toEqual({ episode: 1, embed: "/embed/silo/season-1/episode-1", title: "Серія 1" });
  });

  test("фільм: embed з iframe#embed", () => {
    const p = parseUaserialtopPage(fx("film.html"), FILM);
    expect(p.title).toBe("Астрал");
    expect(p.episodes).toEqual([{ episode: 1, embed: "/embed/insidious/season-1/episode-1", title: "Серія 1" }]);
  });

  test("SERIAL_DATA: озвучки кожної серії, лише ashdi; у S2E10 немає BaibaKoTV", () => {
    const eps = parseUaserialtopSerialData(fx("series-embed-s2.html"))!;
    expect(eps).toHaveLength(10);
    expect(eps[0].voices.map((v) => v.name)).toEqual(["DniproFilm", "Субтитри", "Uaflix", "BaibaKoTV"]);
    expect(eps[9].voices.map((v) => v.name)).not.toContain("BaibaKoTV");
    expect(eps.flatMap((e) => e.voices).every((v) => v.url.includes("ashdi.vip"))).toBe(true);
    expect(eps[0].title).toBe("Серія 1");
  });

  test("фільм: SERIAL_DATA іншої форми → undefined, озвучки з <option>", () => {
    const html = fx("film-embed.html");
    expect(parseUaserialtopSerialData(html)).toBeUndefined();
    expect(parseUaserialtopVoices(html)).toEqual([
      { name: "НЛО-ТВ", url: "https://ashdi.vip/vod/8402" },
      { name: "Monster Mix", url: "https://ashdi.vip/vod/216208" },
    ]);
  });

  test("id озвучки без «|» і пробілів", () => {
    expect(voiceId("багатоголосий закадровий | ICTV")).toBe("uast:багатоголосий-закадровий-ictv");
  });
});

describe("uaserialtop — details через мок мережі", () => {
  afterEach(() => mockRoutes({}));

  test("серіал: сезон = один embed, озвучки-об'єднання, ліниві vod-потоки", async () => {
    const calls = mockRoutes({
      [SILO]: () => fx("series.html"),
      "https://uaserial.top/embed/silo/season-1/episode-1": () => fx("series-embed-s1.html"),
      "https://uaserial.top/embed/silo/season-2/episode-1": () => fx("series-embed-s2.html"),
      // Сезон 3 — 404: його пропускаємо, а не валимо всі деталі.
    });
    const r = await uaserialtop.details(SILO);
    const d = r.details;
    expect(d.title).toBe("Таємниця бункера");
    expect(d.seasons.map((s) => s.id)).toEqual(["1", "2"]);
    expect(d.translators.map((t) => t.name)).toEqual(["DniproFilm", "Субтитри", "Uaflix", "BaibaKoTV"]);
    expect(r.lazy["uast:baibakotv|2|1"]).toStartWith("vod|https://ashdi.vip/vod/");
    expect(r.lazy["uast:baibakotv|2|10"]).toBeUndefined();
    // Сторінка тайтлу + по одному embed на сезон; сторінки інших сезонів не тягнемо.
    expect(calls.map(([u]) => u).filter((u) => !u.includes("/embed/"))).toEqual([SILO]);
    expect(d.translators[0].isActive).toBe(true);
    expect(d.episodes.filter((e) => e.seasonId === "1")).toHaveLength(10);
    expect(r.lazy["uast:dniprofilm|1|1"]).toBe("vod|https://ashdi.vip/vod/92548");
    expect(r.lazy["uast:субтитри|1|1"]).toBe("vod|https://ashdi.vip/vod/255646");
  });

  test("фільм: одна «серія» 1|1 на кожну озвучку, без сезонів", async () => {
    mockRoutes({
      [FILM]: () => fx("film.html"),
      "https://uaserial.top/embed/insidious/season-1/episode-1": () => fx("film-embed.html"),
    });
    const r = await uaserialtop.details(FILM);
    expect(r.details.seasons).toEqual([]);
    expect(r.details.episodes).toEqual([]);
    expect(r.lazy).toEqual({
      "uast:нло-тв|1|1": "vod|https://ashdi.vip/vod/8402",
      "uast:monster-mix|1|1": "vod|https://ashdi.vip/vod/216208",
    });
  });

  test("resolveLazy: сторінка ashdi → HLS", async () => {
    mockRoutes({ "https://ashdi.vip/vod/92548": () => fx("ashdi.html") });
    const s = await uaserialtop.resolveLazy!("vod|https://ashdi.vip/vod/92548", SILO);
    expect(s.qualities[0].hlsUrl).toContain("ashdi.vip");
    await expect(uaserialtop.resolveLazy!("embed|x", SILO)).rejects.toThrow();
  });

  test("каталог: жанр не вміємо → [], мультфільми з двох розділів", async () => {
    mockRoutes({
      "https://uaserial.top/cartoon-movie": () => fx("catalog-films.html"),
      "https://uaserial.top/cartoon-series": () => fx("search.html"),
    });
    expect(await uaserialtop.catalog({ category: "films", genre: "comedy" })).toEqual([]);
    const mixed = await uaserialtop.catalog({ category: "cartoons" });
    expect(mixed.length).toBeGreaterThan(24);
    expect(await uaserialtop.search("  ")).toEqual([]);
  });
});

describe.skipIf(!LIVE)("uaserialtop — живий сайт (RDX_LIVE=1)", () => {
  test("пошук «Бункер» знаходить Silo, потік грається", async () => {
    restoreDirect();
    const cards = await uaserialtop.search("Бункер");
    const silo = cards.find((c) => c.id === "silo");
    expect(silo).toBeDefined();
    const r = await uaserialtop.details(silo!.url);
    const key = Object.keys(r.lazy)[0];
    const s = await uaserialtop.resolveLazy!(r.lazy[key], silo!.url);
    expect(s.qualities[0].hlsUrl).toContain(".m3u8");
  }, 60_000);
});
