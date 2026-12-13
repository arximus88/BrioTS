/**
 * UASerial (uaserial.top). Власне джерело, у UDX/KFDX його немає. Не плутати з UASerials
 * (uaserials.com, `uaserials.ts`) — це інший сайт.
 *
 * - Пошук: `GET /search?query=<запит>`. Серіал у видачі — окрема картка на кожен сезон
 *   (`/silo/season-1`, `/silo/season-2`…), фільм — `/movie-<slug>`. Сезони згортаємо в одну картку.
 * - Сторінка сезону: `<h1 class="title">`, `<div class="original">`, `#select-season`
 *   (поточний сезон — `value="1"`, інші — посилання `/silo/season-2#watch`), `#select-series`
 *   (серії: `value="/embed/silo/season-1/episode-N"`). Опис — лише в `og:description`.
 * - Фільм має ту саму схему: один «сезон» і одна «серія» `/embed/<slug>/season-1/episode-1`.
 * - Embed серіалу містить `window.SERIAL_DATA` з усім сезоном: для кожної серії — озвучки за
 *   плеєрами (`src.ashdi = [{name, link}]`). Тож на сезон — одна сторінка й один embed, а не embed
 *   на кожну серію. Озвучка може бути не в усіх серіях (Silo S2E10 без BaibaKoTV).
 * - Фільм: `iframe#embed[src]`, озвучки — `.voices__wrap option[value]` (у SERIAL_DATA фільму інша форма).
 * - Граємо лише ashdi.vip (`/vod/N`, Playerjs з HLS, Referer не потрібен). `vidsrc` — оригінал без
 *   української, boogiemovie не відповідає, tortuga тут віддає закодований `file` — пропускаємо.
 * - Потоки «ліниві»: `vod|<url ashdi>` — сторінку плеєра тягнемо лише при запуску серії.
 * - Cloudflare без челенджу, Referer і cookies не потрібні (перевірено 13.12.2026).
 */

import { getText, parseHtml } from "../net/http";
import { sortOf } from "./genres";
import { parsePlayerjsHtml } from "./playerjs";
import { collapseWs, normalizeUrl, textOf, YEAR_RE } from "./scrape-utils";
import type {
  Category,
  CatalogQuery,
  CatalogSort,
  DetailsResult,
  EpisodeTab,
  MediaCard,
  SearchItem,
  Source,
  StreamData,
  Translator,
} from "./types";

export const UASERIALTOP_BASE = "https://uaserial.top";
const PREFIX = "uast";

const SEASON_URL_RE = /^\/([^/?#]+)\/season-(\d+)/;
const EMBED_RE = /^\/embed\/([^/]+)\/season-(\d+)\/episode-(\d+)/;
const SEASON_SUFFIX_RE = /\s+\d+\s+сезон$/i;
const TYPE_HREF_RE = /^\/selection\/(movie|serial|cartoon-movie|cartoon-series|anime)\//;
/** Плеєри, які застосунок уміє грати (Playerjs з прямим HLS/MP4). */
const PLAYABLE_HOST_RE = /ashdi\.vip/i;

const pathOf = (url: string): string => {
  try {
    return new URL(url, UASERIALTOP_BASE).pathname;
  } catch {
    return url;
  }
};

const abs = (raw: string): string => normalizeUrl(raw, UASERIALTOP_BASE);

/** Тип за посиланнями-бейджами картки (`/selection/<тип>/…`), інакше — за адресою. */
function entityTypeOf(path: string, badgeHrefs: string[]): string {
  const kind = badgeHrefs.map((h) => TYPE_HREF_RE.exec(h)?.[1]).find(Boolean);
  const isSeason = SEASON_URL_RE.test(path);
  switch (kind) {
    case "anime":
      return "Аніме";
    case "cartoon-movie":
      return "Мультфільм";
    case "cartoon-series":
      return "Мультсеріал";
    case "serial":
      return "Серіал";
    case "movie":
      return "Фільм";
  }
  return isSeason ? "Серіал" : "Фільм";
}

/* ---------------- Картки (пошук і каталог) ---------------- */

export function parseUaserialtopCards(html: string): MediaCard[] {
  const doc = parseHtml(html);
  const out: MediaCard[] = [];
  const bySlug = new Map<string, MediaCard>();
  // У каталозі після справжніх карток ідуть скелетони `.pointer-events--none` — їх пропускаємо.
  for (const item of doc.querySelectorAll(".col.card:not(.pointer-events--none) .item")) {
    if (item.closest(".pointer-events--none")) continue;
    const link = item.querySelector<HTMLAnchorElement>("a[href]");
    const href = link?.getAttribute("href") ?? "";
    if (!href.startsWith("/")) continue;
    const path = pathOf(href);
    const rawTitle = collapseWs(textOf(item.querySelector(".name")) || link?.getAttribute("title") || "");
    if (!rawTitle) continue;

    const year = textOf(item.querySelector(".info__item--year"));
    const badges = [...item.querySelectorAll(".info a[href]")].map((a) => a.getAttribute("href") ?? "");
    const img = item.querySelector("img");
    const poster = img ? abs(img.getAttribute("src") || img.getAttribute("data-src") || "") : "";
    const rating = textOf(item.querySelector(".card__imdb div:last-child")) || undefined;
    const lastEp = textOf(item.querySelector(".last-episode")) || undefined;

    const season = SEASON_URL_RE.exec(path);
    const slug = season ? season[1] : path.replace(/^\//, "");
    const title = rawTitle.replace(SEASON_SUFFIX_RE, "");
    // Лише рік: сегменти miscInfo стають ключами dedup, і спільний жанр («документальний»)
    // зливав різні фільми одного року в одну картку.
    const miscInfo = year;

    const prev = bySlug.get(slug);
    if (prev) {
      // Сезони одного серіалу — одна картка, що веде на найменший сезон.
      const prevSeason = Number(SEASON_URL_RE.exec(pathOf(prev.url))?.[2] ?? 1);
      if (season && Number(season[2]) < prevSeason) {
        // Рік і постер — першого сезону: за ними тайтл зводиться з іншими джерелами.
        prev.url = abs(path);
        prev.poster = poster || prev.poster;
        prev.miscInfo = miscInfo || prev.miscInfo;
      }
      continue;
    }
    const card: MediaCard = {
      id: slug,
      url: abs(path),
      title,
      poster,
      entityType: entityTypeOf(path, badges),
      seriesInfo: season ? lastEp : undefined,
      miscInfo,
      rating,
      altUrls: [],
      source: "uaserialtop",
    };
    bySlug.set(slug, card);
    out.push(card);
  }
  return out;
}

export function buildUaserialtopSearchUrl(query: string): string {
  return `${UASERIALTOP_BASE}/search?query=${encodeURIComponent(query.trim())}`;
}

/* ---------------- Сторінка тайтлу ---------------- */

export interface UaserialtopPage {
  title: string;
  origTitle?: string;
  poster: string;
  imdbRating?: string;
  description: string;
  year?: string;
  infoTable: Array<[string, string]>;
  /** Номер поточного сезону й адреси всіх сезонів (номер → шлях сторінки). */
  season: number;
  seasonPaths: Map<number, string>;
  /** Серії поточного сезону: номер → шлях embed. */
  episodes: Array<{ episode: number; embed: string; title: string }>;
}

export function parseUaserialtopPage(html: string, pageUrl: string): UaserialtopPage {
  const doc = parseHtml(html);
  const meta = (sel: string) => doc.querySelector(sel)?.getAttribute("content") ?? "";
  const path = pathOf(pageUrl);
  const seasonMatch = SEASON_URL_RE.exec(path);
  const season = seasonMatch ? Number(seasonMatch[2]) : 1;

  const title = textOf(doc.querySelector("h1.title")) || meta('meta[property="og:title"]').split(" онлайн")[0];
  const origTitle = textOf(doc.querySelector(".header--title .original, .original")) || undefined;
  const posterImg = doc.querySelector(".poster img");
  const poster = abs(posterImg?.getAttribute("src") || meta('meta[property="og:image"]'));
  const imdbRating =
    collapseWs(textOf(doc.querySelector(".poster__rating > div:last-child") ?? doc.querySelector(".poster__rating"))) ||
    undefined;

  // Повний опис — `.player__description .text`; запасний — `og:description` без SEO-префікса
  // «Дивись X (1 сезон, 2023) онлайн … на uaserial.top.».
  const og = meta('meta[property="og:description"]') || meta('meta[name="description"]');
  const description =
    collapseWs(textOf(doc.querySelector(".player__description .text"))) ||
    og.replace(/^[\s\S]*?uaserial\.top\.\s*/i, "").trim();
  const year =
    textOf(doc.querySelector('.movie-data-item--date a[href*="/year-"]')) ||
    YEAR_RE.exec(og.slice(0, Math.max(0, og.indexOf("uaserial.top"))))?.[0];

  const infoTable: Array<[string, string]> = [];
  for (const row of doc.querySelectorAll(".movie-data-item")) {
    const k = textOf(row.querySelector(".type")).replace(/:$/, "");
    const v = collapseWs(textOf(row.querySelector(".value")));
    if (k && v) infoTable.push([k, v]);
  }
  // Жанри — посиланнями `/selection/<тип>/genre-…` у блоці тайтлу (не в меню сайту).
  const genres = [...doc.querySelectorAll(".movie__genres__container > a[href*='/genre-']")]
    .map((a) => textOf(a))
    // Поруч стоять SEO-добірки «Найкращі серіали в жанрі драма 2023» — це не жанри.
    .filter((g) => g && !/найкращ|\d{4}/i.test(g) && g.split(/\s+/).length <= 3);
  if (genres.length && !infoTable.some(([k]) => /жанр/i.test(k))) infoTable.unshift(["Жанр", [...new Set(genres)].join(", ")]);
  if (year && !infoTable.some(([k]) => /рік|дата/i.test(k))) infoTable.unshift(["Рік", year]);

  const seasonPaths = new Map<number, string>();
  for (const o of doc.querySelectorAll("#select-season option")) {
    const v = o.getAttribute("value") ?? "";
    const n = Number(/\d+/.exec(textOf(o))?.[0] ?? (/^\d+$/.test(v) ? v : NaN));
    if (!Number.isFinite(n)) continue;
    seasonPaths.set(n, v.startsWith("/") ? v.replace(/#.*$/, "") : path);
  }
  if (!seasonPaths.size) seasonPaths.set(season, path);

  const episodes: UaserialtopPage["episodes"] = [];
  const seen = new Set<string>();
  const addEp = (embed: string, label: string) => {
    const m = EMBED_RE.exec(embed);
    if (!m || seen.has(embed)) return;
    seen.add(embed);
    episodes.push({ episode: Number(m[3]), embed, title: label || `Серія ${m[3]}` });
  };
  for (const o of doc.querySelectorAll("#select-series option[data-series-number], #select-series option")) {
    addEp(o.getAttribute("value") ?? "", textOf(o));
  }
  // Фільм: списку серій немає, плеєр — `iframe#embed[src]` (у серіалу там трейлер у data-src).
  if (!episodes.length) {
    const src = doc.querySelector("iframe#embed")?.getAttribute("src") ?? "";
    const m = EMBED_RE.test(src) ? [src, src] : /["'](\/embed\/[^"'#?]+\/season-\d+\/episode-\d+)["']/.exec(html);
    if (m) addEp(m[1], "");
  }
  episodes.sort((a, b) => a.episode - b.episode);
  return { title, origTitle, poster, imdbRating, description, year, infoTable, season, seasonPaths, episodes };
}

/* ---------------- Embed серії: озвучки ---------------- */

export interface UaserialtopVoice {
  name: string;
  url: string;
}

/** Озвучки, які вміємо грати (ashdi), у порядку сайту; дублікати назв зливаємо. */
export function parseUaserialtopVoices(html: string): UaserialtopVoice[] {
  const doc = parseHtml(html);
  const out: UaserialtopVoice[] = [];
  for (const o of doc.querySelectorAll(".voices__wrap option[value]")) {
    const url = (o.getAttribute("value") ?? "").trim();
    const name = collapseWs(textOf(o));
    if (!name || !PLAYABLE_HOST_RE.test(url)) continue;
    if (out.some((v) => v.name === name)) continue;
    out.push({ name, url });
  }
  return out;
}

/**
 * `window.SERIAL_DATA.episodes` з embed серіалу: для кожної серії сезону — ashdi-озвучки.
 * Рядок з масивом — валідний JSON (з `\uXXXX` і `\/`). undefined — якщо це не серіал.
 */
export interface UaserialtopEpisodeVoices {
  title: string;
  voices: UaserialtopVoice[];
}

export function parseUaserialtopSerialData(html: string): UaserialtopEpisodeVoices[] | undefined {
  const raw = /window\.SERIAL_DATA\s*=\s*\{[\s\S]*?episodes:\s*(\[[^\r\n]*\])\s*,?\s*[\r\n]/.exec(html)?.[1];
  if (!raw) return undefined;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!Array.isArray(data)) return undefined;
  const out: UaserialtopEpisodeVoices[] = [];
  for (const ep of data as Array<{ src?: unknown; title?: unknown }>) {
    const src = ep?.src;
    // Фільм: `src` — масив без поділу за плеєрами. Його розбираємо з <option>.
    if (!src || Array.isArray(src) || typeof src !== "object") return undefined;
    const list = (src as Record<string, unknown>).ashdi;
    const voices: UaserialtopVoice[] = [];
    if (Array.isArray(list)) {
      for (const v of list as Array<{ name?: unknown; link?: unknown }>) {
        const name = typeof v?.name === "string" ? collapseWs(v.name) : "";
        const url = typeof v?.link === "string" ? v.link : "";
        if (name && PLAYABLE_HOST_RE.test(url) && !voices.some((x) => x.name === name)) voices.push({ name, url });
      }
    }
    out.push({ title: typeof ep.title === "string" ? collapseWs(ep.title) : "", voices });
  }
  return out;
}

/** Стабільний ідентифікатор озвучки: однакова назва в різних серіях — та сама озвучка. */
export function voiceId(name: string): string {
  // Лише літери й цифри: «|» у назві («закадровий | ICTV») зламав би ключ `<tid>|<s>|<e>`.
  const slug = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return `${PREFIX}:${slug || "0"}`;
}

/* ---------------- Мережа ---------------- */

const fetchPage = (url: string, referer = UASERIALTOP_BASE + "/") => getText(url, { referer });

async function search(query: string): Promise<MediaCard[]> {
  if (!query.trim()) return [];
  return parseUaserialtopCards(await fetchPage(buildUaserialtopSearchUrl(query)));
}

async function resolvePlayer(url: string, referer: string): Promise<StreamData> {
  const html = await getText(url, { referer });
  const stream = parsePlayerjsHtml(html, PREFIX, "")?.defaultStream;
  if (!stream) throw new Error("Не вдалося отримати відеопотік з плеєра UASerial");
  return stream;
}

/** Сезонів буває під сорок (Сімпсони): тягнемо не все одразу й не довше, ніж чекає агрегатор. */
const SEASON_CONCURRENCY = 6;
const SEASONS_DEADLINE_MS = 3000;

/** Озвучки єдиної «серії» фільму — з <option> плеєрів у його embed. */
async function movieVoices(embed: string, referer: string): Promise<UaserialtopVoice[]> {
  return parseUaserialtopVoices(await fetchPage(abs(embed), referer).catch(() => ""));
}

/**
 * Серії й озвучки сезону — з одного embed першої серії (`window.SERIAL_DATA` містить увесь сезон).
 * Сторінка сезону для цього не потрібна: адреса embed передбачувана.
 */
async function loadSeason(slug: string, n: number, referer: string): Promise<UaserialtopEpisodeVoices[] | null> {
  const html = await fetchPage(`${UASERIALTOP_BASE}/embed/${slug}/season-${n}/episode-1`, referer).catch(() => "");
  const eps = parseUaserialtopSerialData(html);
  return eps?.length ? eps : null;
}

/** Виконує задачі з обмеженою паралельністю до дедлайну; незавершені — null. */
async function boundedUntil<T>(tasks: Array<() => Promise<T>>, limit: number, deadlineMs: number): Promise<Array<T | null>> {
  const out: Array<T | null> = tasks.map(() => null);
  const stopAt = Date.now() + deadlineMs;
  let next = 0;
  const worker = async () => {
    while (next < tasks.length && Date.now() < stopAt) {
      const i = next++;
      out[i] = await tasks[i]().catch(() => null);
    }
  };
  await Promise.race([
    Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker)),
    new Promise((r) => setTimeout(r, deadlineMs)),
  ]);
  return out;
}

function translatorFor(name: string, first: boolean): Translator {
  return {
    id: voiceId(name),
    name,
    language: /субтитр|оригінал/i.test(name) ? undefined : "uk",
    isActive: first,
    isPremium: false,
  };
}

async function details(itemUrl: string): Promise<DetailsResult> {
  const page = parseUaserialtopPage(await fetchPage(itemUrl), itemUrl);
  const path = pathOf(itemUrl);
  const seasonMatch = SEASON_URL_RE.exec(path);
  const isMovie = !seasonMatch;
  const translators: Translator[] = [];
  const addVoice = (name: string) => {
    if (!translators.some((t) => t.id === voiceId(name))) translators.push(translatorFor(name, translators.length === 0));
  };
  const episodes: EpisodeTab[] = [];
  const lazy: Record<string, string> = {};

  if (isMovie) {
    const embed = page.episodes[0]?.embed;
    for (const v of embed ? await movieVoices(embed, itemUrl) : []) {
      addVoice(v.name);
      lazy[`${voiceId(v.name)}|1|1`] = `vod|${v.url}`;
    }
  } else {
    // Поточний сезон — першим, далі найближчі до нього: якщо дедлайн спрацює, відпадуть далекі.
    const slug = seasonMatch[1];
    const nums = [...page.seasonPaths.keys()].sort((a, b) => Math.abs(a - page.season) - Math.abs(b - page.season) || a - b);
    const loaded = await boundedUntil(
      nums.map((n) => () => loadSeason(slug, n, itemUrl)),
      SEASON_CONCURRENCY,
      SEASONS_DEADLINE_MS,
    );
    const bySeason = new Map<number, UaserialtopEpisodeVoices[]>();
    nums.forEach((n, i) => {
      if (loaded[i]) bySeason.set(n, loaded[i]!);
    });
    for (const n of [...bySeason.keys()].sort((a, b) => a - b)) {
      bySeason.get(n)!.forEach((e, i) => {
        // Номер серії — з назви («Серія 7»), інакше за порядком (SERIAL_DATA іде по порядку серій).
        const epNo = Number(/\d+/.exec(e.title)?.[0] ?? i + 1);
        episodes.push({ seasonId: String(n), episodeId: String(epNo), title: e.title || `Серія ${epNo}` });
        for (const v of e.voices) {
          addVoice(v.name);
          lazy[`${voiceId(v.name)}|${n}|${epNo}`] = `vod|${v.url}`;
        }
      });
    }
  }

  const seasonIds = [...new Set(episodes.map((e) => Number(e.seasonId)))].sort((a, b) => a - b);
  return {
    details: {
      id: seasonMatch?.[1] ?? path.replace(/^\//, ""),
      url: itemUrl,
      title: page.title,
      origTitle: page.origTitle,
      poster: page.poster,
      imdbRating: page.imdbRating,
      description: page.description,
      infoTable: page.infoTable,
      translators,
      seasons: seasonIds.map((n) => ({ id: String(n), title: `${n} сезон` })),
      episodes,
      related: [],
    },
    streams: {},
    lazy,
  };
}

export function uaserialtopCardsToSearchItems(cards: MediaCard[]): SearchItem[] {
  return cards.slice(0, 6).map((c) => ({
    title: c.title,
    year: YEAR_RE.exec(c.miscInfo)?.[0],
    entityType: c.entityType,
    rating: c.rating,
    url: c.url,
  }));
}

/* ---------------- Каталог ---------------- */

/** Мультфільми на сайті — два розділи: повнометражні й серіали. */
const CATEGORY_PATHS: Record<Category, string[]> = {
  films: ["/movie"],
  series: ["/serial"],
  cartoons: ["/cartoon-movie", "/cartoon-series"],
  anime: ["/anime"],
};

/** Порядок сайту (`?priority=`): `date` — за новизною (типовий), ще `popular`, `rating`. */
const PRIORITY: Record<CatalogSort, string | undefined> = { new: undefined, popular: "popular", rating: "rating" };

export function buildUaserialtopCatalogUrls(category: Category, page = 1, sort: CatalogSort = "new"): string[] {
  const priority = PRIORITY[sort];
  return CATEGORY_PATHS[category].map(
    (p) => `${UASERIALTOP_BASE}${p}${page > 1 ? `/${page}` : ""}${priority ? `?priority=${priority}` : ""}`,
  );
}

export const uaserialtop: Source = {
  id: "uaserialtop",
  name: "UASerial",
  baseUrl: UASERIALTOP_BASE,

  owns(url: string): boolean {
    return url.includes("uaserial.top");
  },

  async catalog(q: CatalogQuery): Promise<MediaCard[]> {
    // Жанрів і років поки не вміємо — не підмішуємо нефільтровані картки.
    if (q.genre !== undefined || q.year !== undefined) return [];
    const lists = await Promise.all(
      buildUaserialtopCatalogUrls(q.category, q.page, sortOf(q)).map((u) => fetchPage(u).then(parseUaserialtopCards)),
    );
    // Два розділи мультфільмів — упереміш, по одній картці з кожного.
    const out: MediaCard[] = [];
    for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i]) out.push(l[i]);
    return out;
  },

  search,

  async autocomplete(query: string): Promise<SearchItem[]> {
    return uaserialtopCardsToSearchItems(await search(query));
  },

  details,

  resolveLazy(payload: string, refererUrl: string): Promise<StreamData> {
    if (payload.startsWith("vod|")) return resolvePlayer(payload.slice("vod|".length), refererUrl);
    return Promise.reject(new Error("Невідомий формат потоку"));
  },
};
