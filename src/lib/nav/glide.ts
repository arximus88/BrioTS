/**
 * Плавна прокрутка для пульта.
 *
 * Системна (`scroll-behavior: smooth`) на затиснутій стрілці заїкається й відкочується: кожен повтор
 * обриває попередню анімацію й починає нову з розгону. Тут анімація одна на контейнер, а повтори
 * лише пересувають її ціль, тож рух неперервний.
 */

/** За скільки мс відстань до цілі зменшується в e разів (уся прокрутка ≈ 4 × TAU). */
const TAU = 70;
/** Довгий кадр не має перетворюватись на стрибок. */
const MAX_DT = 50;

/** Наступна позиція на шляху до цілі: завжди між `pos` і `target`. */
export function approach(pos: number, target: number, dtMs: number): number {
  const next = pos + (target - pos) * (1 - Math.exp(-Math.min(dtMs, MAX_DT) / TAU));
  return Math.abs(target - next) < 0.7 ? target : next;
}

type Axis = "scrollTop" | "scrollLeft";
interface Glide {
  pos: number;
  target: number;
  /** Що контейнер показував після нашого останнього кроку. */
  seen: number;
}

const active = new Map<HTMLElement, Partial<Record<Axis, Glide>>>();
let last = 0;
let running = false;

function put(el: HTMLElement, axis: Axis, v: number): void {
  el.scrollTo({ [axis === "scrollTop" ? "top" : "left"]: v, behavior: "instant" });
}

function frame(t: number): void {
  const dt = last ? t - last : 16;
  last = t;
  for (const [el, axes] of active) {
    for (const axis of ["scrollTop", "scrollLeft"] as const) {
      const g = axes[axis];
      if (!g) continue;
      // Вміст над екраном змінив висоту, і рушій підсунув прокрутку, — зсуваємось разом із ним.
      const shift = el[axis] - g.seen;
      if (Math.abs(shift) > 1.5) {
        g.pos += shift;
        g.target += shift;
      }
      g.pos = approach(g.pos, g.target, dt);
      put(el, axis, g.pos);
      g.seen = el[axis];
      if (g.pos === g.target) delete axes[axis];
    }
    if (!el.isConnected || (!axes.scrollTop && !axes.scrollLeft)) active.delete(el);
  }
  running = active.size > 0;
  if (running) requestAnimationFrame(frame);
}

/** Куди контейнер їде (або де стоїть). */
export function goal(el: HTMLElement, axis: Axis): number {
  return active.get(el)?.[axis]?.target ?? el[axis];
}

/** Плавно, якщо в контейнера `scroll-behavior: smooth`, інакше одразу. */
export function glideTo(el: HTMLElement, axis: Axis, target: number): void {
  if (getComputedStyle(el).scrollBehavior !== "smooth") return put(el, axis, target);
  let axes = active.get(el);
  if (!axes) active.set(el, (axes = {}));
  const g = axes[axis];
  if (g) g.target = target;
  else axes[axis] = { pos: el[axis], target, seen: el[axis] };
  if (!running) {
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }
}
