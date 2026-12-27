import { afterAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  animeon,
  buildAnimeonCatalogUrl,
  plainDescription,
  splitStreams,
} from "../../src/lib/sources/animeon";
import { mockRoutes, restoreDirect } from "./mock-net";

const fx = (p: string) => readFileSync(new URL(`../fixtures/animeon/${p}`, import.meta.url), "utf8");
const API = "https://animeon.club/api";
const LIVE = process.env.RDX_LIVE === "1";

afterAll(restoreDirect);

describe("animeon — URL каталогу", () => {
  test("лише аніме; новинки — онгоінги за переглядами", () => {
    expect(buildAnimeonCatalogUrl({ category: "films" })).toBeNull();
    const u = buildAnimeonCatalogUrl({ category: "anime", page: 2 })!;
    expect(u).toContain("pageIndex=2");
    expect(u).toContain("status=ongoing");
    expect(u).toContain("sortType=views");
  });
  test("сортування, жанр і рік", () => {
    expect(buildAnimeonCatalogUrl({ category: "anime", sort: "rating" })).toContain("sortType=weighted-rating");
    expect(buildAnimeonCatalogUrl({ category: "anime", genre: "fiction", year: 2024 })).toContain(
      "genres=sci-fi&releaseDate=2024%2C2024",
    );
    // Жанру, якого AnimeON не має, — не підмішуємо нефільтроване.
    expect(buildAnimeonCatalogUrl({ category: "anime", genre: "western" })).toBeNull();
  });
});

describe("animeon — відповіді API (фікстури)", () => {
  test("каталог → картки", async () => {
    mockRoutes({ [buildAnimeonCatalogUrl({ category: "anime" })!]: fx("catalog.json") });
    const cards = await animeon.catalog({ category: "anime" });
    expect(cards.length).toBe(24);
    for (const c of cards) {
      expect(c.source).toBe("animeon");
      expect(c.entityType).toBe("Аніме");
      expect(c.url).toMatch(/^https:\/\/animeon\.club\/anime\/\d+-/);
      expect(c.poster).toMatch(/^https:\/\/animeon\.club\/api\/uploads\/images\//);
    }
  });

  test("пошук: укр. назва, рік і англ. назва в miscInfo", async () => {
    mockRoutes({ [`${API}/anime/search?text=${encodeURIComponent("Фрірен")}`]: fx("search.json") });
    const cards = await animeon.search("Фрірен");
    const main = cards.find((c) => c.url.endsWith("/924-provodzhalnytsya-friren"))!;
    expect(main.title).toBe("Проводжальниця Фрірен");
    expect(main.miscInfo).toBe("2023 • Frieren: Beyond Journey's End");
    expect(main.rating).toBe("9.3");
    const items = await animeon.autocomplete("Фрірен");
    expect(items.find((i) => i.url === main.url)).toMatchObject({ year: "2023", origTitle: "Frieren: Beyond Journey's End" });
  });

  test("тайтл: метадані, жанри, ліниві серії Ashdi", async () => {
    const slug = "8011-vybachte-za-moyikh-brativ";
    mockRoutes({ [`${API}/anime/${slug}`]: fx("detail-8011.json"), [`${API}/player/8011`]: fx("player-8011.json") });
    const r = await animeon.details(`https://animeon.club/anime/${slug}`);
    expect(r.details.title.length).toBeGreaterThan(0);
    expect(r.details.infoTable.find(([k]) => k === "Жанр")?.[1].length).toBeGreaterThan(0);
    expect(r.details.translators.length).toBeGreaterThan(0);
    expect(r.details.translators.every((t) => t.id.startsWith("aon:"))).toBe(true);
    // У цього тайтлу серії — сторінки плеєра ashdi.vip/vod/N: потоки «ліниві».
    expect(Object.keys(r.streams)).toEqual([]);
    const lazy = Object.entries(r.lazy);
    expect(lazy.length).toBeGreaterThan(0);
    expect(lazy[0][0]).toMatch(/^aon:\d+\|1\|\d+$/);
    expect(lazy[0][1]).toMatch(/^vod\|https:\/\/ashdi\.vip\/vod\/\d+$/);
  });

  test("опис: markdown-посилання → текст", () => {
    expect(plainDescription("​[Короля демонів](https://x) переможено\\(!\\)")).toBe("Короля демонів переможено(!)");
  });

  test("прямі .m3u8 лишаються готовими потоками", () => {
    const hls = { qualities: [{ label: "Auto", hlsUrl: "https://ashdi.vip/x/index.m3u8" }], defaultQuality: "Auto", subtitles: [] };
    const vod = { qualities: [{ label: "Auto", mp4Url: "https://ashdi.vip/vod/1" }], defaultQuality: "Auto", subtitles: [] };
    const r = splitStreams({ "aon:0|1|1": hls, "aon:0|1|2": vod });
    expect(Object.keys(r.streams)).toEqual(["aon:0|1|1"]);
    expect(r.lazy).toEqual({ "aon:0|1|2": "vod|https://ashdi.vip/vod/1" });
  });
});

describe.skipIf(!LIVE)("animeon — живі запити (RDX_LIVE=1)", () => {
  test("Фрірен: пошук → тайтл → потік", async () => {
    restoreDirect();
    const hit = (await animeon.search("Фрірен")).find((c) => c.url.includes("/924-"))!;
    const r = await animeon.details(hit.url);
    expect(r.details.translators.length).toBeGreaterThan(3);
    const key = Object.keys(r.streams)[0] ?? Object.keys(r.lazy)[0];
    expect(key).toBeDefined();
  }, 30_000);
});
