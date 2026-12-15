/**
 * AnimeON (animeon.club) — українське аніме через відкритий JSON API сайту.
 *
 * - Каталог: `GET /api/anime?pageSize&pageIndex&sort&sortType&status&genres&releaseDate`.
 * - Пошук: `GET /api/anime/search?text=…` → `{ result, count }`.
 * - Тайтл: `GET /api/anime/<slug>` (назви укр./англ./ориг., жанри, студія, фон).
 * - Плеєри: `GET /api/player/<id>` — список плеєрів; у плеєра Ashdi поле `json` — готове
 *   дерево Playerjs (озвучка → сезон → серія). У серії `file` — або вже `.m3u8` (потік є одразу),
 *   або сторінка плеєра `ashdi.vip/vod/N` — тоді потік «лінивий» (`vod|<url>`), як у UASerial.top.
 *   Moon (moonanime) і Fenix поки пропускаємо: перший віддає 400, другий потребує окремого розбирача.
 * - Картинки: `/api/uploads/images/<файл>`.
 */
import { getText } from "../net/http";
import type { GenreId } from "./genres";
import { sortOf } from "./genres";
import { parsePlayerjsHtml, parsePlayerjsTree } from "./playerjs";
import type { CatalogQuery, DetailsResult, MediaCard, SearchItem, Source, StreamData } from "./types";

export const ANIMEON_BASE = "https://animeon.club";
const API = `${ANIMEON_BASE}/api`;
const PAGE_SIZE = 24;
const JSON_HEADERS = { Accept: "application/json" };

/** Наші канонічні жанри → slug жанру AnimeON (перевірено на живому API). */
const GENRE_SLUG: Partial<Record<GenreId, string>> = {
  action: "action",
  comedy: "comedy",
  drama: "drama",
  romance: "romance",
  fantasy: "fantasy",
  fiction: "sci-fi",
  isekai: "isekai",
  adventures: "adventure",
  detective: "detective",
  horror: "horror",
  thriller: "suspense",
  sport: "sports",
  mecha: "mecha",
  school: "school",
  supernatural: "supernatural",
  slice: "slice-of-life",
  shounen: "shounen",
  mystic: "mystery",
  historical: "historical",
  military: "military",
};

interface AonImage {
  original?: string | null;
  preview?: string | null;
}

interface AonGenre {
  nameUa?: string;
  slug?: string;
}

export interface AonAnime {
  id: number;
  slug: string;
  titleUa: string;
  titleEn?: string | null;
  titleOriginal?: string | null;
  description?: string | null;
  releaseDate?: string | null;
  episodes?: number | null;
  episodesAired?: number | null;
  episodeTime?: string | null;
  rating?: string | null;
  malScored?: string | null;
  type?: string | null;
  status?: string | null;
  age?: string | null;
  image?: AonImage | null;
  backgroundImage?: string | null;
  genres?: AonGenre[] | null;
  studio?: { name?: string } | null;
}

interface AonPlayer {
  name: string;
  json?: string | null;
}

const imageUrl = (file: string | null | undefined): string => (file ? `${API}/uploads/images/${file}` : "");

export function animeUrl(slug: string): string {
  return `${ANIMEON_BASE}/anime/${slug}`;
}

/** Рейтинг сайту, а для свіжих тайтлів (ще «0.0») — оцінка MAL. */
function ratingOf(a: AonAnime): string | undefined {
  for (const v of [a.rating, a.malScored]) {
    const n = parseFloat(v ?? "");
    if (Number.isFinite(n) && n > 0) return n.toFixed(1);
  }
  return undefined;
}

export function aonToCard(a: AonAnime): MediaCard {
  const year = a.releaseDate && /^\d{4}$/.test(a.releaseDate) ? a.releaseDate : "";
  const card: MediaCard = {
    id: String(a.id),
    url: animeUrl(a.slug),
    title: a.titleUa.trim(),
    poster: imageUrl(a.image?.preview ?? a.image?.original),
    entityType: "Аніме",
    miscInfo: [year, a.titleEn?.trim()].filter(Boolean).join(" • "),
    altUrls: [],
    source: "animeon",
  };
  const rating = ratingOf(a);
  if (rating) card.rating = rating;
  return card;
}

/** Markdown опису → звичайний текст: посилання лишають лише підпис, без нуль-ширинних пробілів. */
export function plainDescription(md: string | null | undefined): string {
  return (md ?? "")
    .replace(/​/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\\([()[\]*_])/g, "$1")
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** URL каталогу для запиту; `null` — AnimeON такий запит не вміє (інша категорія чи жанр). */
export function buildAnimeonCatalogUrl(q: CatalogQuery): string | null {
  if (q.category !== "anime") return null;
  const params: Record<string, string> = {
    pageSize: String(PAGE_SIZE),
    pageIndex: String(Math.max(1, q.page ?? 1)),
    sort: "DESC",
  };
  const sort = sortOf(q);
  if (sort === "rating") params.sortType = "weighted-rating";
  else if (sort === "popular") params.sortType = "views";
  else {
    // «Новинки»: API не сортує за датою оновлення, тож беремо онгоінги за переглядами —
    // свіжі серії найпопулярнішого, що виходить зараз.
    params.status = "ongoing";
    params.sortType = "views";
  }
  if (q.genre) {
    const slug = GENRE_SLUG[q.genre as GenreId];
    if (!slug) return null;
    params.genres = slug;
  }
  if (q.year) params.releaseDate = `${q.year},${q.year}`;
  const qs = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `${API}/anime?${qs}`;
}

async function getJson<T>(url: string): Promise<T> {
  return JSON.parse(await getText(url, { headers: JSON_HEADERS, referer: ANIMEON_BASE })) as T;
}

async function catalog(q: CatalogQuery): Promise<MediaCard[]> {
  const url = buildAnimeonCatalogUrl(q);
  if (!url) return [];
  const data = await getJson<{ results?: AonAnime[] }>(url);
  return (data.results ?? []).map(aonToCard);
}

async function search(query: string): Promise<MediaCard[]> {
  const q = query.trim();
  if (!q) return [];
  const data = await getJson<{ result?: AonAnime[] }>(`${API}/anime/search?text=${encodeURIComponent(q)}`);
  return (data.result ?? []).map(aonToCard);
}

export function aonCardsToSearchItems(cards: MediaCard[]): SearchItem[] {
  return cards.map((c) => ({
    title: c.title,
    origTitle: c.miscInfo.split(" • ")[1] || undefined,
    year: /^\d{4}/.exec(c.miscInfo)?.[0],
    entityType: c.entityType,
    rating: c.rating,
    url: c.url,
  }));
}

/** Інфо-таблиця тайтлу: ключ «Жанр» — як в інших джерел, з нього екран робить чипи жанрів. */
export function aonInfoTable(a: AonAnime): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  const push = (k: string, v: string | null | undefined) => {
    if (v && v.trim()) rows.push([k, v.trim()]);
  };
  push("Рік", a.releaseDate);
  push("Жанр", (a.genres ?? []).map((g) => g.nameUa ?? "").filter(Boolean).join(", "));
  push("Студія", a.studio?.name);
  const eps = a.episodes ? `${a.episodesAired ?? a.episodes} з ${a.episodes}` : "";
  push("Серій", eps + (a.episodeTime ? ` (${a.episodeTime})` : ""));
  push("Оцінка MAL", a.malScored && parseFloat(a.malScored) > 0 ? a.malScored : "");
  push("Вік", a.age);
  return rows;
}

const isDirect = (u: string | undefined): boolean => Boolean(u && /\.(m3u8|mp4)(\?|$)/i.test(u));

/** Готові потоки (`.m3u8`/`.mp4`) лишаються, сторінки плеєра (`ashdi.vip/vod/N`) стають «лінивими». */
export function splitStreams(all: Record<string, StreamData>): {
  streams: Record<string, StreamData>;
  lazy: Record<string, string>;
} {
  const streams: Record<string, StreamData> = {};
  const lazy: Record<string, string> = {};
  for (const [key, s] of Object.entries(all)) {
    const q = s.qualities[0];
    const url = q?.hlsUrl ?? q?.mp4Url;
    if (s.qualities.every((x) => isDirect(x.hlsUrl ?? x.mp4Url))) streams[key] = s;
    else if (url) lazy[key] = `vod|${url}`;
  }
  return { streams, lazy };
}

async function resolvePlayer(url: string, referer: string): Promise<StreamData> {
  const html = await getText(url, { referer });
  const stream = parsePlayerjsHtml(html, "aon", "")?.defaultStream;
  if (!stream) throw new Error("Не вдалося отримати відеопотік з плеєра AnimeON");
  return stream;
}

async function details(itemUrl: string): Promise<DetailsResult> {
  const slug = itemUrl.replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() ?? "";
  const a = await getJson<AonAnime>(`${API}/anime/${encodeURIComponent(slug)}`);
  const players = await getJson<AonPlayer[]>(`${API}/player/${a.id}`).catch(() => [] as AonPlayer[]);
  const ashdi = players.find((p) => p.name.toLowerCase() === "ashdi" && p.json);
  const parsed = ashdi?.json ? parsePlayerjsTree(ashdi.json, "aon", "AnimeON") : undefined;
  const { streams, lazy } = splitStreams(parsed?.streams ?? {});

  const orig = [a.titleEn, a.titleOriginal].map((s) => s?.trim()).find((s) => s && s !== a.titleUa.trim());
  return {
    details: {
      id: String(a.id),
      url: animeUrl(a.slug),
      title: a.titleUa.trim(),
      origTitle: orig,
      poster: imageUrl(a.image?.original ?? a.image?.preview),
      highResPoster: a.backgroundImage ? imageUrl(a.backgroundImage) : undefined,
      description: plainDescription(a.description),
      infoTable: aonInfoTable(a),
      translators: parsed?.translators ?? [],
      seasons: parsed?.seasons ?? [],
      episodes: parsed?.episodes ?? [],
      initialStreams: Object.values(streams)[0],
      related: [],
    },
    streams,
    lazy,
  };
}

export const animeon: Source = {
  id: "animeon",
  name: "AnimeON",
  baseUrl: ANIMEON_BASE,
  owns: (url) => url.includes("animeon.club"),
  catalog,
  search,
  async autocomplete(query) {
    return aonCardsToSearchItems(await search(query));
  },
  details,
  resolveLazy(payload: string, refererUrl: string): Promise<StreamData> {
    if (payload.startsWith("vod|")) return resolvePlayer(payload.slice("vod|".length), refererUrl);
    return Promise.reject(new Error("Невідомий формат потоку"));
  },
};
