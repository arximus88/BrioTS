/**
 * Скріншоти для README: `bun run screenshots`.
 *
 * Знімає 4 кадри 1920×1080 у `assets/screenshots/`: головна, пошук, сторінка серіалу, плеєр.
 * Бере вже запущений dev-сервер (`bun run dev`, порт 1420), а якщо його нема — піднімає свій.
 * Браузер — системний Chromium (`CHROMIUM=/шлях`, щоб узяти інший), профіль щоразу чистий:
 * без історії переглядів. Акцент — лаймовий, як у логотипі (`SHOTS_ACCENT=ember|lagoon|violet|lime`).
 *
 * Ключ TMDB із `.env.local` дає фон і опис на банері головної; без нього банер простіший.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { chromium, type Page } from "playwright-core";

const URL = process.env.SHOTS_URL ?? "http://localhost:1420/";
const OUT = new globalThis.URL("../assets/screenshots/", import.meta.url).pathname;
const QUERY = process.env.SHOTS_QUERY ?? "Таємниця бункера";
/** Сезон і серія (з 1) для сторінки серіалу й плеєра. */
const ACCENT = process.env.SHOTS_ACCENT ?? "lime";
const SEASON = Number(process.env.SHOTS_SEASON ?? 2);
const EPISODE = Number(process.env.SHOTS_EPISODE ?? 3);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function reachable(): Promise<boolean> {
  try {
    return (await fetch(URL, { signal: AbortSignal.timeout(1500) })).ok;
  } catch {
    return false;
  }
}

async function ensureDevServer(): Promise<ChildProcess | null> {
  if (await reachable()) return null;
  console.log("dev-сервер не відповідає — запускаю свій");
  const proc = spawn("bun", ["run", "dev"], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    if (await reachable()) return proc;
    await sleep(500);
  }
  proc.kill();
  throw new Error(`dev-сервер не піднявся на ${URL}`);
}

async function shot(page: Page, name: string) {
  await sleep(1500); // картинки й переходи фокуса
  await page.screenshot({ path: `${OUT}${name}.jpeg`, type: "jpeg", quality: 85 });
  console.log(`✓ ${name}.jpeg`);
}

async function home(page: Page) {
  await page.goto(URL);
  await page.getByRole("heading", { name: "Популярні фільми" }).waitFor({ timeout: 30_000 });
  // Фон банера (TMDB) приходить пізніше за сам банер: чекаємо, поки картинка справді завантажиться.
  await page
    .waitForFunction(() => {
      const img = document.querySelector<HTMLImageElement>(".hero-backdrop");
      return Boolean(img && img.complete && img.naturalWidth > 0);
    }, null, { timeout: 15_000 })
    .catch(() => console.warn("фон банера не завантажився (нема ключа TMDB?)"));
  await shot(page, "home");
}

async function search(page: Page) {
  await page.evaluate(async () => {
    // @ts-expect-error модуль dev-сервера Vite, не файлова система
    const { router } = await import("/src/lib/router.svelte.ts");
    router.tab = "search";
  });
  const input = page.locator("main input");
  await input.fill(QUERY);
  await page.getByRole("button", { name: "Знайти" }).click();
  const first = page.locator("main button:has(img)").first();
  await first.waitFor({ timeout: 30_000 });
  await first.focus();
  await shot(page, "search");
  await page.keyboard.press("Enter");
}

async function details(page: Page) {
  await page.locator(".details .episodes .chip").first().waitFor({ timeout: 45_000 });
  const seasons = page.locator(".details .block").first().locator(".chip");
  if ((await page.locator(".details h2", { hasText: "Сезон" }).count()) && (await seasons.count()) >= SEASON) {
    await seasons.nth(SEASON - 1).click();
  }
  const eps = page.locator(".details .episodes .chip");
  await eps.first().focus(); // фокус-подія має спрацювати й на серії з тим самим номером в іншому сезоні
  await eps.nth(EPISODE - 1).focus();
  // Прокрутка: щоб у кадр влізли сезони, серії й озвучки.
  await page.evaluate(() => {
    const sc = document.querySelector<HTMLElement>(".details .scroll")!;
    const voice = [...document.querySelectorAll(".details .block")].find((b) => b.textContent?.includes("Озвучка"));
    if (!voice) return;
    sc.style.scrollBehavior = "auto";
    sc.scrollTop += voice.getBoundingClientRect().bottom - innerHeight + 60;
  });
  await shot(page, "details");
}

async function player(page: Page) {
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) > 2, null, { timeout: 45_000 });
  await page.evaluate(() => {
    const v = document.querySelector("video")!;
    v.currentTime = Math.min(600, v.duration / 4);
  });
  await sleep(3000);
  await page.keyboard.press("ArrowDown"); // панель керування
  await page.keyboard.press("ArrowDown"); // ряд серій
  await shot(page, "player");
}

const server = await ensureDevServer();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium" });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  // Налаштування застосунку (`rdx3:settings`) — до його старту, щоб акцент був з першого кадру.
  await page.addInitScript((accent) => localStorage.setItem("rdx3:settings", JSON.stringify({ accent })), ACCENT);
  await home(page);
  await search(page);
  await details(page);
  await player(page);
} finally {
  await browser.close();
  server?.kill();
}
