/**
 * Бібліотека користувача: історія переглядів, «Дивитися пізніше», налаштування, історія пошуку.
 * Реактивні ($state) і синхронізовані з localStorage.
 */
import type { MediaCard, SourceId } from "../sources/types";
import { load, save } from "./persist";

export interface Progress {
  url: string;
  title: string;
  poster: string;
  source: SourceId;
  entityType: string;
  translatorId?: string;
  season: number;
  episode: number;
  positionSec: number;
  durationSec: number;
  updatedAt: number;
  /** Серіал (навіть якщо S1E1) чи фільм. У старих записах немає. */
  isSeries?: boolean;
}

/** Елемент списку «Дивитися пізніше» (раніше — «закладка»). */
export interface Bookmark {
  url: string;
  title: string;
  poster: string;
  source: SourceId;
  entityType: string;
  addedAt: number;
  /** Категорія закладки в застосунках KFDX (`planned`, `favorites`); з'являється після синхронізації. */
  category?: string;
}

/** Зміна, яку зробила людина. Її слухає синхронізація (src/lib/sync). */
export interface LibraryChange {
  kind: "progress" | "watchLater";
  urls: string[];
  removed: boolean;
}

export type Accent = "ember" | "lagoon" | "violet" | "lime" | "neutral";

export interface Settings {
  accent: Accent;
  uiSounds: boolean;
  autoplayNext: boolean;
  /** Скільки секунд перемотувати кнопками ◀▶ у плеєрі. */
  seekStepSec: number;
}

const DEFAULT_SETTINGS: Settings = {
  accent: "lime",
  uiSounds: true,
  autoplayNext: true,
  seekStepSec: 10,
};

const MAX_HISTORY = 100;
const MAX_SEARCHES = 12;

/** Доля перегляду, після якої тайтл вважається переглянутим. */
const WATCHED_AT = 0.95;

const done = (p: Progress) => p.durationSec > 0 && p.positionSec / p.durationSec >= WATCHED_AT;

/**
 * «Дивитися пізніше» живе під ключем `watchlater`. Старі закладки (`bookmarks`) переносяться
 * один раз: якщо нового ключа ще немає — беремо закладки й зберігаємо вже під новим.
 */
function loadWatchLater(): Bookmark[] {
  const current = load<Bookmark[] | null>("watchlater", null);
  if (current) return current;
  const legacy = load<Bookmark[]>("bookmarks", []);
  save("watchlater", legacy);
  return legacy;
}

class Library {
  progress = $state<Progress[]>(load("progress", []));
  watchLater = $state<Bookmark[]>(loadWatchLater());
  settings = $state<Settings>({ ...DEFAULT_SETTINGS, ...load<Partial<Settings>>("settings", {}) });
  searches = $state<string[]>(load("searches", []));
  onchange: ((c: LibraryChange) => void) | null = null;

  /** Стан після злиття з іншими пристроями; `onchange` не спрацьовує. */
  applySync(progress: Progress[], watchLater: Bookmark[]): void {
    this.progress = progress.slice(0, MAX_HISTORY);
    this.watchLater = watchLater;
    save("progress", this.progress);
    save("watchlater", this.watchLater);
  }

  /** Незавершені перегляди, найсвіжіші першими. */
  get continueWatching(): Progress[] {
    return this.progress.filter((p) => !done(p));
  }

  /** Переглянуті до кінця (≥ 95 %), найсвіжіші першими. */
  get watched(): Progress[] {
    return this.progress.filter(done);
  }

  progressFor(url: string): Progress | undefined {
    return this.progress.find((p) => p.url === url);
  }

  saveProgress(p: Omit<Progress, "updatedAt">): void {
    const rest = this.progress.filter((x) => x.url !== p.url);
    this.progress = [{ ...p, updatedAt: Date.now() }, ...rest].slice(0, MAX_HISTORY);
    save("progress", this.progress);
    this.onchange?.({ kind: "progress", urls: [p.url], removed: false });
  }

  removeProgress(url: string): void {
    this.progress = this.progress.filter((p) => p.url !== url);
    save("progress", this.progress);
    this.onchange?.({ kind: "progress", urls: [url], removed: true });
  }

  clearProgress(): void {
    const urls = this.progress.map((p) => p.url);
    this.progress = [];
    save("progress", this.progress);
    this.onchange?.({ kind: "progress", urls, removed: true });
  }

  inWatchLater(url: string): boolean {
    return this.watchLater.some((b) => b.url === url);
  }

  /** Додає або прибирає тайтл зі списку «Дивитися пізніше»; повертає новий стан. */
  toggleWatchLater(card: Pick<MediaCard, "url" | "title" | "poster" | "source" | "entityType">): boolean {
    if (this.inWatchLater(card.url)) {
      this.watchLater = this.watchLater.filter((b) => b.url !== card.url);
    } else {
      const { url, title, poster, source, entityType } = card;
      this.watchLater = [{ url, title, poster, source, entityType, addedAt: Date.now() }, ...this.watchLater];
    }
    save("watchlater", this.watchLater);
    const added = this.inWatchLater(card.url);
    this.onchange?.({ kind: "watchLater", urls: [card.url], removed: !added });
    return added;
  }

  /** @deprecated Сумісність зі старими викликами: закладки тепер — «Дивитися пізніше». */
  get bookmarks(): Bookmark[] {
    return this.watchLater;
  }

  /** @deprecated Див. `inWatchLater`. */
  isBookmarked(url: string): boolean {
    return this.inWatchLater(url);
  }

  /** @deprecated Див. `toggleWatchLater`. */
  toggleBookmark(card: Pick<MediaCard, "url" | "title" | "poster" | "source" | "entityType">): boolean {
    return this.toggleWatchLater(card);
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    save("settings", this.settings);
  }

  rememberSearch(q: string): void {
    const t = q.trim();
    if (t.length < 2) return;
    this.searches = [t, ...this.searches.filter((s) => s.toLowerCase() !== t.toLowerCase())].slice(0, MAX_SEARCHES);
    save("searches", this.searches);
  }

  clearSearches(): void {
    this.searches = [];
    save("searches", this.searches);
  }
}

export const library = new Library();
