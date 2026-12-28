/**
 * Зменшення важких обкладинок на льоту.
 *
 * Деякі сайти віддають постери до 2000×3000: розпакований такий постер займає 24 МБ пам'яті,
 * а показуємо ми його у 240 px. Тому картинки цих сайтів качаємо самі, у фоновому потоці
 * стискаємо до `TARGET_W` і показуємо вже зменшену копію. Не вийшло — показуємо оригінал.
 */
import { getBlob } from "./net/http";

/** Сайти, де трапляються великі оригінали; решта віддає готові мініатюри до 260 px. */
const HEAVY_HOSTS = new Set(["uaserial.top", "uafix.net", "eneyida.tv"]);
/** Вистачає і на постер (240 px), і на картку 16:9 (420 px) зі збільшенням у фокусі. */
const TARGET_W = 480;
/** Ледь більші за потрібне не перетискаємо. */
const KEEP_W = 600;
/** Скільки зменшених копій тримати (≈ 40 КБ кожна). */
const MAX_CACHED = 300;
/** Такі легкі файли великими не бувають — фоновий потік заради них не займаємо. */
const LIGHT_BYTES = 60_000;
const TIMEOUT_MS = 15_000;

export function needsShrink(url: string): boolean {
  try {
    return HEAVY_HOSTS.has(new URL(url).hostname.replace(/^www\./, ""));
  } catch {
    return false;
  }
}

/** Код потоку — рядком: застосунок на ТВ відкрито з file://, звідки окремий файл воркера не запустити. */
const WORKER = `
let tail = Promise.resolve();
async function run(blob) {
  const bmp = await createImageBitmap(blob);
  try {
    if (bmp.width <= ${KEEP_W}) return blob;
    const w = ${TARGET_W}, h = Math.round(bmp.height * w / bmp.width);
    const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { alpha: false });
    g.imageSmoothingQuality = "medium";
    g.drawImage(bmp, 0, 0, w, h);
    return await c.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  } finally { bmp.close(); }
}
// По одній: кілька розпакованих оригіналів водночас — це сотні мегабайтів.
onmessage = (e) => {
  const { id, blob } = e.data;
  tail = tail.then(() => run(blob)).then((b) => postMessage({ id, blob: b }), () => postMessage({ id }));
};`;

let worker: Worker | null | undefined;
let nextId = 0;
const waiting = new Map<number, (b: Blob | undefined) => void>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" })));
    worker.onmessage = (e: MessageEvent<{ id: number; blob?: Blob }>) => {
      waiting.get(e.data.id)?.(e.data.blob);
      waiting.delete(e.data.id);
    };
    worker.onerror = () => {
      worker = null;
      for (const done of waiting.values()) done(undefined);
      waiting.clear();
    };
  } catch {
    worker = null;
  }
  return worker;
}

const cache = new Map<string, Promise<string>>();

async function make(url: string): Promise<string> {
  if (!getWorker()) return url;
  const original = await getBlob(url, TIMEOUT_MS);
  if (original.size < LIGHT_BYTES) return URL.createObjectURL(original);
  const w = getWorker();
  if (!w) return url;
  const small = await new Promise<Blob | undefined>((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    w.postMessage({ id, blob: original });
  });
  return small ? URL.createObjectURL(small) : url;
}

/** Адреса зменшеної копії (`blob:`) або сам `url`, якщо зменшити не вдалося. Ніколи не падає. */
export function shrink(url: string): Promise<string> {
  let p = cache.get(url);
  if (p) {
    cache.delete(url); // нещодавні — в кінець
  } else {
    p = make(url).catch(() => url);
    const oldest = cache.size >= MAX_CACHED ? cache.entries().next().value : undefined;
    if (oldest) {
      cache.delete(oldest[0]);
      // Уже показані картинки це не чіпає: свої дані вони тримають самі.
      void oldest[1].then((u) => u.startsWith("blob:") && URL.revokeObjectURL(u));
    }
  }
  cache.set(url, p);
  return p;
}
