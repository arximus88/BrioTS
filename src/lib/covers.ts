import { fromAction } from "svelte/attachments";

/**
 * Черга обкладинок: `<img {@attach cover(() => url)}>` замість `src`.
 *
 * Полиця з'являється одразу з 20 картками, і без черги всі обкладинки вантажаться й розпаковуються
 * саме під час прокрутки. Тому:
 * - одночасно вантажаться щонайбільше `MAX_ACTIVE`;
 * - поки користувач гортає (і ще `QUIET_MS`), нові не починаються;
 * - коли гортання скінчилось, першими йдуть обкладинки, які видно на екрані.
 */
const MAX_ACTIVE = 6;
const QUIET_MS = 200;
/** Запас навколо видимої області, px: сусідні картки готові до того, як до них догортають. */
const MARGIN = 700;

export interface CoverQueue<T> {
  /** Додає групу на початок черги, зберігаючи порядок усередині групи. */
  add(items: T[]): void;
  remove(item: T): void;
  /** Елемент завантажився, впав або зник. */
  done(item: T): void;
  /** Користувач гортає: нові завантаження чекають. */
  hold(): void;
}

export function createCoverQueue<T>(
  start: (item: T) => void,
  opts: {
    max: number;
    quietMs: number;
    /** Чи видно елемент просто зараз: після паузи такі йдуть першими. */
    visible?: (item: T) => boolean;
    now?: () => number;
    later?: (fn: () => void, ms: number) => void;
  },
): CoverQueue<T> {
  const now = opts.now ?? (() => performance.now());
  const later = opts.later ?? ((fn, ms) => void setTimeout(fn, ms));
  let pending: T[] = [];
  const active = new Set<T>();
  let quietAt = -Infinity;
  let waking = false;

  function pump() {
    const wait = quietAt - now();
    if (wait > 0) {
      if (pending.length && !waking) {
        waking = true;
        later(() => {
          waking = false;
          if (opts.visible && quietAt <= now()) {
            const seen = new Set(pending.filter(opts.visible));
            pending = [...seen, ...pending.filter((i) => !seen.has(i))];
          }
          pump();
        }, wait);
      }
      return;
    }
    while (active.size < opts.max && pending.length) {
      const item = pending.shift()!;
      active.add(item);
      start(item);
    }
  }

  return {
    add(items) {
      const fresh = items.filter((i) => !active.has(i));
      pending = [...fresh, ...pending.filter((i) => !fresh.includes(i))];
      pump();
    },
    remove(item) {
      pending = pending.filter((i) => i !== item);
      if (active.delete(item)) pump();
    },
    done(item) {
      if (active.delete(item)) pump();
    },
    hold() {
      quietAt = now() + opts.quietMs;
    },
  };
}

function onScreen(img: HTMLElement): boolean {
  const r = img.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
}

const urls = new WeakMap<HTMLImageElement, string>();
const queue = createCoverQueue<HTMLImageElement>(
  (img) => {
    const url = urls.get(img);
    if (url) img.src = url;
    else queue.done(img);
  },
  { max: MAX_ACTIVE, quietMs: QUIET_MS, visible: onScreen },
);

if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => e.key.startsWith("Arrow") && queue.hold(), true);
}

const observers = new WeakMap<Element, IntersectionObserver>();

/** Один спостерігач на ряд чи сітку. Коли картка поруч, вона стає в чергу. */
function observerFor(root: Element): IntersectionObserver {
  let io = observers.get(root);
  if (!io) {
    io = new IntersectionObserver(
      (entries) => {
        const near = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLImageElement);
        for (const img of near) io!.unobserve(img);
        if (near.length) queue.add(near);
      },
      { root, rootMargin: `${MARGIN}px` },
    );
    observers.set(root, io);
  }
  return io;
}

function coverAction(img: HTMLImageElement, url: string) {
  const root = img.closest("[data-nav-group]") ?? img.closest("main");
  const io = root && observerFor(root);
  const settled = () => queue.done(img);
  img.addEventListener("load", settled);
  img.addEventListener("error", settled);
  urls.set(img, url);
  if (io) io.observe(img);
  else queue.add([img]);
  return {
    update(next: string) {
      if (next === urls.get(img)) return;
      urls.set(img, next);
      // Ще чекає — візьме нову адресу сама; вже показана чи вантажиться — міняємо на місці.
      if (img.src) img.src = next;
    },
    destroy() {
      io?.unobserve(img);
      img.removeEventListener("load", settled);
      img.removeEventListener("error", settled);
      queue.remove(img);
    },
  };
}

export const cover = (url: () => string) => fromAction(coverAction, url);
