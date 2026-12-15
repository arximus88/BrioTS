/**
 * Великий банер на «Головній»: що показати й з яким підписом.
 *
 * Кандидати — «Новинки» (стрічка головної) і популярні фільми й серіали. Із них:
 * - відкидаються тайтли без постера й ті, що вже є в історії переглядів;
 * - решта ранжується: рейтинг, свіжість року, на скількох сайтах є тайтл,
 *   чи він і новий, і популярний водночас, і чи збігається тип (фільм, серіал,
 *   аніме, мультфільм) з тим, що людина дивиться найчастіше;
 * - з п'ятірки найкращих щодня показується інший, щоб банер не застигав.
 *
 * Жанрів у картках каталогу немає (вони лише на сторінці тайтлу), тож «смак»
 * рахується за типом, а не за жанром.
 */
import { categoryFeed, homeFeed } from "./sources";
import { deduplicateCards } from "./sources/dedup";
import { ratingValue } from "./sources/genres";
import { resolveTmdbMatch } from "./sources/tmdb";
import type { MediaCard } from "./sources/types";

export type HeroLabel = "Для вас" | "Популярне" | "Новинка";
export type Kind = "films" | "series" | "anime" | "cartoons";

export interface HeroPick {
  card: MediaCard;
  label: HeroLabel;
  /** Широкий кадр з TMDB (лише з ключем), інакше null. */
  backdrop: string | null;
  /** Опис у 1–2 речення з TMDB (лише з ключем і якщо є український переклад), інакше "". */
  overview: string;
}

export interface HeroContext {
  /** URL тайтлів з історії переглядів. */
  seen: Set<string>;
  /** Типи з історії: скільки тайтлів кожного типу людина дивилась. */
  kinds: Map<Kind, number>;
  /** Поточний рік і номер дня — для свіжості й щоденної ротації. */
  year: number;
  day: number;
}

const TOP = 5;

export function kindOf(entityType: string | undefined): Kind {
  const t = (entityType ?? "").toLowerCase();
  if (t.includes("аніме") || t.includes("anime")) return "anime";
  if (t.includes("мульт")) return "cartoons";
  if (t.includes("серіал") || t.includes("series") || t.includes("шоу")) return "series";
  return "films";
}

export function yearOf(card: Pick<MediaCard, "miscInfo" | "title">): number {
  const m = /\b(19[5-9]\d|20[0-4]\d)\b/.exec(`${card.miscInfo} ${card.title}`);
  return m ? Number(m[1]) : NaN;
}

interface Scored {
  card: MediaCard;
  score: number;
  isNew: boolean;
  isPopular: boolean;
  forYou: boolean;
}

/** Ранжування кандидатів. Чиста функція — без мережі, тестується окремо. */
export function rankHero(fresh: MediaCard[], popular: MediaCard[], ctx: HeroContext): Scored[] {
  const urlsOf = (c: MediaCard) => [c.url, ...c.altUrls];
  const freshUrls = new Set(fresh.flatMap(urlsOf));
  const popularUrls = new Set(popular.flatMap(urlsOf));
  const totalSeen = [...ctx.kinds.values()].reduce((a, b) => a + b, 0);

  const out: Scored[] = [];
  for (const card of deduplicateCards([...fresh, ...popular])) {
    const urls = urlsOf(card);
    if (!card.poster || urls.some((u) => ctx.seen.has(u))) continue;

    const isNew = urls.some((u) => freshUrls.has(u));
    const isPopular = urls.some((u) => popularUrls.has(u));
    const rating = ratingValue(card.rating);
    const year = yearOf(card);
    const share = totalSeen ? (ctx.kinds.get(kindOf(card.entityType)) ?? 0) / totalSeen : 0;

    let score = Number.isNaN(rating) ? 40 : rating * 10; // без рейтингу — як 4/10
    if (!Number.isNaN(year)) score += year >= ctx.year - 1 ? 15 : year >= ctx.year - 3 ? 5 : 0;
    score += Math.min(card.altUrls.length, 3) * 8; // є на кількох сайтах — тайтл помітний
    if (isPopular) score += 10;
    if (isNew && isPopular) score += 10;
    score += share * 20;

    out.push({ card, score, isNew, isPopular, forYou: totalSeen >= 3 && share >= 0.5 });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function labelOf(s: Pick<Scored, "forYou" | "isPopular">): HeroLabel {
  if (s.forYou) return "Для вас";
  return s.isPopular ? "Популярне" : "Новинка";
}

/** Щоденна ротація: сьогодні — n-й з найкращих. */
export function pickOfDay<T>(ranked: T[], day: number): T | undefined {
  const top = ranked.slice(0, TOP);
  return top.length ? top[day % top.length] : undefined;
}

export function contextFrom(history: Array<{ url: string; entityType: string }>, now = new Date()): HeroContext {
  const kinds = new Map<Kind, number>();
  for (const h of history) kinds.set(kindOf(h.entityType), (kinds.get(kindOf(h.entityType)) ?? 0) + 1);
  return {
    seen: new Set(history.map((h) => h.url)),
    kinds,
    year: now.getFullYear(),
    day: Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000),
  };
}

const settle = (p: Promise<MediaCard[]>) => p.catch(() => [] as MediaCard[]);

/** Тайтл для банера; `null`, якщо жодне джерело нічого не віддало. */
export async function loadHero(ctx: HeroContext): Promise<HeroPick | null> {
  const [fresh, films, series] = await Promise.all([
    settle(homeFeed()),
    settle(categoryFeed({ category: "films", sort: "popular" })),
    settle(categoryFeed({ category: "series", sort: "popular" })),
  ]);
  const chosen = pickOfDay(rankHero(fresh, [...films, ...series], ctx), ctx.day);
  if (!chosen) return null;
  const { card } = chosen;
  const year = yearOf(card);
  const match = await resolveTmdbMatch(
    card.title,
    undefined,
    Number.isNaN(year) ? undefined : String(year),
    ({ films: "movie", series: "tv" } as const)[kindOf(card.entityType) as "films" | "series"],
  ).catch(() => null);
  return { card, label: labelOf(chosen), backdrop: match?.backdropUrl ?? null, overview: match?.overview ?? "" };
}
