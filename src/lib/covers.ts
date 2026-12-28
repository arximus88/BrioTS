import { fromAction } from "svelte/attachments";
import { needsShrink, shrink, WIDE_W } from "./shrink";

/**
 * Черга обкладинок: `<img {@attach cover(() => url, POSTER_W)}>` замість `src`.
 *
 * Обкладинки мають бути на місці ще до того, як до них догортають, але двадцять завантажень
 * за одне натискання гальмують прокрутку. Тому:
 * - картка вже на екрані → вантажиться негайно, поза чергою й лімітом;
 * - решта (полиці готуються на кілька наперед, див. FeedRail) вантажиться у фоні по черзі;
 * - поки користувач гортає (і ще `QUIET_MS`), фон не зупиняється, а лише сповільнюється.
 */
const MAX_ACTIVE = 6;
const MAX_ACTIVE_SCROLLING = 2;
const QUIET_MS = 200;

export interface CoverQueue<T> {
  /** У фонову чергу, у порядку появи. */
  add(item: T): void;
  /** Елемент на екрані: почати негайно. */
  urgent(item: T): void;
  remove(item: T): void;
  /** Елемент завантажився, впав або зник. */
  done(item: T): void;
  /** Користувач гортає: фон вантажиться повільніше. */
  scrolling(): void;
}

export function createCoverQueue<T>(
  start: (item: T) => void,
  opts: {
    max: number;
    maxScrolling: number;
    quietMs: number;
    now?: () => number;
    later?: (fn: () => void, ms: number) => void;
  },
): CoverQueue<T> {
  const now = opts.now ?? (() => performance.now());
  const later = opts.later ?? ((fn, ms) => void setTimeout(fn, ms));
  // Set зберігає порядок додавання й видаляє за O(1).
  const pending = new Set<T>();
  const active = new Set<T>();
  let quietAt = -Infinity;
  let waking = false;

  function begin(item: T) {
    pending.delete(item);
    active.add(item);
    start(item);
  }

  function pump() {
    const wait = quietAt - now();
    const limit = wait > 0 ? opts.maxScrolling : opts.max;
    for (const item of pending) {
      if (active.size >= limit) break;
      begin(item);
    }
    if (wait > 0 && pending.size && !waking) {
      waking = true;
      later(() => {
        waking = false;
        pump();
      }, wait);
    }
  }

  return {
    add(item) {
      if (active.has(item)) return;
      pending.add(item);
      pump();
    },
    urgent(item) {
      if (pending.has(item)) begin(item);
    },
    remove(item) {
      pending.delete(item);
      if (active.delete(item)) pump();
    },
    done(item) {
      if (active.delete(item)) pump();
    },
    scrolling() {
      quietAt = now() + opts.quietMs;
    },
  };
}

const urls = new WeakMap<HTMLImageElement, string>();
const widths = new WeakMap<HTMLImageElement, number>();
/** Уже почали вантажити: нова адреса має діяти одразу, а не чекати черги. */
const started = new WeakSet<HTMLImageElement>();

function show(img: HTMLImageElement) {
  const url = urls.get(img) ?? "";
  started.add(img);
  if (!needsShrink(url)) {
    img.src = url;
    return;
  }
  void shrink(url, widths.get(img) ?? WIDE_W).then((src) => {
    // Поки зменшували, картка могла зникнути чи дістати іншу картинку.
    if (urls.get(img) === url) img.src = src;
  });
}

const queue = createCoverQueue<HTMLImageElement>(show, {
  max: MAX_ACTIVE,
  maxScrolling: MAX_ACTIVE_SCROLLING,
  quietMs: QUIET_MS,
});

if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => e.key.startsWith("Arrow") && queue.scrolling(), true);
}

let onScreen: IntersectionObserver | undefined;

/** Один спостерігач на весь застосунок: коли картка з'являється на екрані, її черга — зараз. */
function screenObserver(): IntersectionObserver {
  onScreen ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      onScreen!.unobserve(e.target);
      queue.urgent(e.target as HTMLImageElement);
    }
  });
  return onScreen;
}

function coverAction(img: HTMLImageElement, url: string) {
  const settled = () => {
    onScreen?.unobserve(img);
    queue.done(img);
  };
  img.addEventListener("load", settled);
  img.addEventListener("error", settled);
  urls.set(img, url);
  screenObserver().observe(img);
  queue.add(img);
  return {
    update(next: string) {
      if (next === urls.get(img)) return;
      urls.set(img, next);
      // Ще чекає — візьме нову адресу сама; вже показана чи вантажиться — міняємо на місці.
      if (started.has(img)) show(img);
    },
    destroy() {
      urls.delete(img);
      onScreen?.unobserve(img);
      img.removeEventListener("load", settled);
      img.removeEventListener("error", settled);
      queue.remove(img);
    },
  };
}

/** `width` — до якої ширини зменшувати важкі оригінали (POSTER_W, WIDE_W). */
export const cover = (url: () => string, width: number) =>
  fromAction((img: HTMLImageElement, u: string) => {
    widths.set(img, width);
    return coverAction(img, u);
  }, url);
