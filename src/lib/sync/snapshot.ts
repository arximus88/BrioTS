/**
 * Переклад між нашою бібліотекою й зліпком KFDX Sync.
 *
 * Останній злитий зліпок зберігається цілком («дзеркало»): у ньому лишається те, чого BrioTS
 * не показує (категорії «Дивлюсь» і «Переглянуто», прогрес кожної серії), і воно не губиться
 * для інших застосунків. Наші записи накладаються поверх.
 *
 * Синхронізуються лише сайти, які знають застосунки KFDX: картку з UAKino вони б не відкрили.
 * Такі записи просто лишаються на цьому телевізорі.
 */
import type { Bookmark, Progress } from "../store/library.svelte";
import type { SourceId } from "../sources/types";
import { createEmptySnapshot, type SyncSnapshot, type SyncWatchProgress } from "./merge";

/** Стільки записів прогресу лишає злиття KFDX; більше надсилати нема сенсу. */
const PROGRESS_MAX = 60;
/** Категорії, що відповідають нашому «Дивитися пізніше». UDX-TV типово кладе в `favorites`. */
const LATER = new Set(["planned", "favorites"]);
const SHARED_VOICES = /^(eneyida|uas|uafix|anitube):/;

const sec = (ms: number) => Math.floor(ms / 1000);

/** Ідентифікатор тайтлу, однаковий з `details.id` у KFDX; `null` — сайту там немає. */
export function sharedId(url: string): { id: string; source: SourceId } | null {
  let host: string;
  let path: string;
  try {
    const u = new URL(url);
    host = u.hostname.replace(/^www\./, "");
    path = u.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
  const num = /\/(\d+)-/.exec(path)?.[1];
  const slug = path.slice(path.lastIndexOf("/") + 1);
  if (host.startsWith("eneyida.")) return num ? { id: `en-${num}`, source: "eneyida" } : null;
  if (host.startsWith("uaserials.")) return num ? { id: `uas_${num}`, source: "uaserials" } : null;
  if (host.startsWith("anitube.")) return num ? { id: `at-${num}`, source: "anitube" } : null;
  if (host.startsWith("uafix.")) return slug ? { id: `uf-${slug}`, source: "uafix" } : null;
  return null;
}

const idOf = (url: string) => sharedId(url)?.id;

const seriesLike = (p: Progress) => p.isSeries ?? (p.season > 1 || p.episode > 1 || /серіал/i.test(p.entityType));

function toRemote(p: Progress, id: string): SyncWatchProgress {
  const series = seriesLike(p);
  return {
    media_id: id,
    media_url: p.url,
    title: p.title,
    orig_title: null,
    poster_url: p.poster,
    media_type: series ? "series" : "movie",
    translator_id: p.translatorId && SHARED_VOICES.test(p.translatorId) ? p.translatorId : null,
    translator_name: null,
    season: series ? p.season : null,
    episode: series ? p.episode : null,
    position_sec: Math.floor(p.positionSec),
    duration_sec: Math.floor(p.durationSec),
    updated_at: sec(p.updatedAt),
  };
}

/** Зліпок цього пристрою: дзеркало з накладеними свіжішими записами бібліотеки. */
export function toSnapshot(mirror: SyncSnapshot, progress: Progress[], later: Bookmark[]): SyncSnapshot {
  const prog = new Map(mirror.progress.map((p) => [p.media_id, p]));
  const marks = new Map(mirror.bookmarks.map((b) => [b.media_id, b]));
  const episodes = { ...mirror.episodes };

  for (const p of progress.slice(0, PROGRESS_MAX)) {
    const id = idOf(p.url);
    if (!id) continue;
    const next = toRemote(p, id);
    if ((prog.get(id)?.updated_at ?? 0) >= next.updated_at) continue;
    prog.set(id, next);
    if (next.season == null || next.episode == null) continue;
    const { season, episode, position_sec, duration_sec, updated_at } = next;
    episodes[id] = [
      ...(episodes[id] ?? []).filter((e) => e.season !== season || e.episode !== episode),
      { media_id: id, season, episode, position_sec, duration_sec, updated_at },
    ];
  }

  for (const b of later) {
    const id = idOf(b.url);
    if (!id || (marks.get(id)?.added_at ?? 0) >= sec(b.addedAt)) continue;
    marks.set(id, {
      media_id: id,
      media_url: b.url,
      title: b.title,
      poster_url: b.poster,
      media_type: /фільм/i.test(b.entityType) && !/серіал/i.test(b.entityType) ? "film" : "series",
      year_info: null,
      rating: null,
      category: b.category ?? "planned",
      added_at: sec(b.addedAt),
    });
  }

  return { ...mirror, updated_at: sec(Date.now()), progress: [...prog.values()], bookmarks: [...marks.values()], episodes };
}

function entityType(source: SourceId, mediaType: string): string {
  if (source === "anitube") return "Аніме";
  return mediaType === "series" ? "Серіал" : "Фільм";
}

/** Бібліотека після злиття. Локальні записи, яких у зліпку бути не може (інші сайти, давня історія), лишаються. */
export function fromSnapshot(
  s: SyncSnapshot,
  progress: Progress[],
  later: Bookmark[],
): { progress: Progress[]; watchLater: Bookmark[] } {
  // Навпаки, бо списки йдуть від найсвіжішого: з двох записів того самого тайтлу лишається новіший.
  const mine = new Map([...progress].reverse().map((p) => [idOf(p.url) ?? p.url, p]));
  for (const p of s.progress) {
    const shared = sharedId(p.media_url);
    const local = mine.get(p.media_id);
    if (!shared || (local && sec(local.updatedAt) >= p.updated_at)) continue;
    mine.set(p.media_id, {
      url: local?.url ?? p.media_url,
      title: p.title,
      poster: p.poster_url || local?.poster || "",
      source: shared.source,
      entityType: local?.entityType ?? entityType(shared.source, p.media_type),
      translatorId: p.translator_id ?? undefined,
      season: p.season ?? 1,
      episode: p.episode ?? 1,
      positionSec: p.position_sec,
      durationSec: p.duration_sec,
      updatedAt: p.updated_at * 1000,
      isSeries: p.media_type === "series",
    });
  }
  for (const [id, p] of mine) if ((s.deleted_progress[id] ?? 0) >= sec(p.updatedAt)) mine.delete(id);

  const marks = new Map([...later].reverse().map((b) => [idOf(b.url) ?? b.url, b]));
  for (const b of s.bookmarks) {
    const shared = sharedId(b.media_url);
    const local = marks.get(b.media_id);
    if (!shared || (local && sec(local.addedAt) >= b.added_at)) continue;
    if (!LATER.has(b.category)) {
      marks.delete(b.media_id); // на іншому пристрої перенесли в «Дивлюсь» чи «Переглянуто»
      continue;
    }
    marks.set(b.media_id, {
      url: local?.url ?? b.media_url,
      title: b.title,
      poster: b.poster_url || local?.poster || "",
      source: shared.source,
      entityType: local?.entityType ?? entityType(shared.source, b.media_type),
      addedAt: b.added_at * 1000,
      category: b.category,
    });
  }
  for (const [id, b] of marks) if ((s.deleted_bookmarks[id] ?? 0) >= sec(b.addedAt)) marks.delete(id);

  return {
    progress: [...mine.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    watchLater: [...marks.values()].sort((a, b) => b.addedAt - a.addedAt),
  };
}

/** Людина щось видалила чи повернула: позначка про видалення, щоб інший пристрій не воскресив запис. */
export function noteChange(
  mirror: SyncSnapshot,
  kind: "progress" | "watchLater",
  urls: string[],
  removed: boolean,
  now = Date.now(),
): SyncSnapshot {
  const ids = new Set(urls.map(idOf).filter((id) => id !== undefined));
  const mark = (rec: Record<string, number>) => {
    const out = { ...rec };
    for (const id of ids) {
      if (removed) out[id] = sec(now);
      else delete out[id];
    }
    return out;
  };
  if (kind === "watchLater") {
    return {
      ...mirror,
      deleted_bookmarks: mark(mirror.deleted_bookmarks),
      bookmarks: removed ? mirror.bookmarks.filter((b) => !ids.has(b.media_id)) : mirror.bookmarks,
    };
  }
  return {
    ...mirror,
    deleted_progress: mark(mirror.deleted_progress),
    progress: removed ? mirror.progress.filter((p) => !ids.has(p.media_id)) : mirror.progress,
    episodes: removed
      ? Object.fromEntries(Object.entries(mirror.episodes).filter(([id]) => !ids.has(id)))
      : mirror.episodes,
  };
}

export { createEmptySnapshot };
