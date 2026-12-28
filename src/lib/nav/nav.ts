/**
 * Просторова навігація пультом.
 *
 * - Фокусовані елементи позначені `data-nav` (action `focusable`).
 * - Шари (`navScope`) — модалки й оверлеї: навігація не виходить за верхній шар.
 * - Групи (`data-nav-group`) пам'ятають останній фокус: повертаючись у ряд карток,
 *   потрапляєш на ту саму картку, а не на найближчу геометрично.
 * - Обробники дій (`onAction`) — стек; верхній бачить подію першим і може її поглинути.
 * - `data-nav-pending` — місце, де картки ще вантажаться: «вниз» на них чекає.
 * - Вліво/вправо — лише в межах ряду; вгору/вниз — найближчий ряд, без діагоналей.
 * - Зони (`data-nav-zone="sidebar" | "content"`): стрілки не виходять за межі зони.
 *   Меню — верхня панель: «вниз» з неї у вміст, «вгору» з верхнього ряду вмісту — у меню.
 *   У бокове меню — лише «вліво» з лівого краю вмісту, назад — «вправо».
 *   Вгору/вниз на краю екрана лише докручують його до початку чи кінця.
 */
import { fromAction } from "svelte/attachments";
import { glideTo, goal } from "./glide";
import { actionOf, isTextField, type Action } from "../platform/keys";

type Handler = (a: Action, e: KeyboardEvent) => boolean | void;

const handlers: Handler[] = [];
const scopes: HTMLElement[] = [];
const groupMemory = new WeakMap<Element, HTMLElement>();

/** Реєструє обробник дій; повертає функцію зняття. Пізніший має пріоритет. */
export function onAction(h: Handler): () => void {
  handlers.push(h);
  return () => {
    const i = handlers.lastIndexOf(h);
    if (i >= 0) handlers.splice(i, 1);
  };
}

function activeScope(): ParentNode {
  for (let i = scopes.length - 1; i >= 0; i--) {
    if (scopes[i].isConnected) return scopes[i];
  }
  return document;
}

function visible(el: HTMLElement): boolean {
  if (el.hasAttribute("disabled") || el.closest("[inert]")) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function candidates(scope: ParentNode): HTMLElement[] {
  const out: HTMLElement[] = [];
  scope.querySelectorAll<HTMLElement>("[data-nav]").forEach((el) => {
    if (visible(el)) out.push(el);
  });
  return out;
}

export function focusEl(el: HTMLElement | null | undefined): boolean {
  if (!el) return false;
  el.focus({ preventScroll: true });
  reveal(el);
  const group = el.closest("[data-nav-group]");
  if (group) groupMemory.set(group, el);
  const zone = zoneOf(el);
  if (zone) zoneMemory.set(zone, el);
  return true;
}

const SIDEBAR = '[data-nav-zone="sidebar"]';
const CONTENT = '[data-nav-zone="content"]';
const zoneMemory = new WeakMap<Element, HTMLElement>();
/** Користувач вибрав розділ, а вміст ще вантажиться: перший елемент забере фокус з меню. */
let enterPending = false;

function zoneOf(el: Element): Element | null {
  return el.closest("[data-nav-zone]");
}

/** Пункт меню поточного розділу (або той, де фокус був востаннє). */
export function focusSidebar(): boolean {
  const bar = document.querySelector<HTMLElement>(SIDEBAR);
  if (!bar) return false;
  const cur = bar.querySelector<HTMLElement>("[aria-current='page']");
  return focusEl(cur && visible(cur) ? cur : candidates(bar)[0]);
}

/** Повертає фокус у вміст екрана: туди, де він був, або на перший елемент. */
export function focusContent(): boolean {
  const zone = document.querySelector<HTMLElement>(CONTENT);
  if (!zone) return false;
  const last = zoneMemory.get(zone);
  if (last && last.isConnected && visible(last)) return focusEl(last);
  enterPending = !focusFirstIn(zone);
  return !enterPending;
}

function focusFirstIn(scope: ParentNode): boolean {
  const auto = scope.querySelector<HTMLElement>("[data-nav-autofocus]");
  if (auto && visible(auto)) return focusEl(auto);
  return focusEl(candidates(scope)[0]);
}

/**
 * Фокус на `data-nav-autofocus` у шарі або на перший доступний елемент.
 * Без модалок — лише у вмісті екрана: бокове меню ніколи не «ловить» фокус саме.
 */
export function focusFirst(scope: ParentNode = activeScope()): boolean {
  if (scope === document) return focusContent() || focusSidebar();
  return focusFirstIn(scope);
}

type Dir = "up" | "down" | "left" | "right";

const px = (v: string) => parseFloat(v) || 0;

/**
 * Прокручує лише справжні скрол-контейнери (overflow: auto|scroll), а не
 * `overflow: hidden` — scrollIntoView зсував і їх (у плеєрі «їхав» заголовок).
 * Якщо елемент повністю видно на самому початку/кінці прокрутки, туди й їдемо:
 * з верхнього ряду видно шапку екрана, з нижнього — його кінець.
 */
function reveal(el: HTMLElement): void {
  const er = el.getBoundingClientRect();
  const em = getComputedStyle(el);
  for (let c = el.parentElement; c && c !== document.body; c = c.parentElement) {
    const cs = getComputedStyle(c);
    const scrollY = /auto|scroll/.test(cs.overflowY) && c.scrollHeight > c.clientHeight;
    const scrollX = /auto|scroll/.test(cs.overflowX) && c.scrollWidth > c.clientWidth;
    if (!scrollX && !scrollY) continue;
    const cr = c.getBoundingClientRect();
    if (scrollY) {
      const top = er.top - cr.top + c.scrollTop - px(cs.scrollPaddingTop) - px(em.scrollMarginTop);
      const bottom = er.bottom - cr.top + c.scrollTop + px(cs.scrollPaddingBottom) + px(em.scrollMarginBottom);
      const t = axis(goal(c, "scrollTop"), c.clientHeight, c.scrollHeight, top, bottom);
      if (t !== null) glideTo(c, "scrollTop", t);
    }
    if (scrollX) {
      const left = er.left - cr.left + c.scrollLeft - px(cs.scrollPaddingLeft) - px(em.scrollMarginLeft);
      const right = er.right - cr.left + c.scrollLeft + px(cs.scrollPaddingRight) + px(em.scrollMarginRight);
      const t = axis(goal(c, "scrollLeft"), c.clientWidth, c.scrollWidth, left, right);
      if (t !== null) glideTo(c, "scrollLeft", t);
    }
  }
}

/** Докручує вертикальні скрол-контейнери елемента до початку (up) чи кінця (down). */
function toEdge(el: HTMLElement, dir: "up" | "down"): void {
  for (let c = el.parentElement; c && c !== document.body; c = c.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(c).overflowY) && c.scrollHeight > c.clientHeight) {
      glideTo(c, "scrollTop", dir === "up" ? 0 : c.scrollHeight - c.clientHeight);
    }
  }
}

/** Нова позиція прокрутки по одній осі або null, якщо елемент і так видно. */
function axis(pos: number, view: number, total: number, start: number, end: number): number | null {
  const max = total - view;
  const lo = end - view; // мінімальна позиція, за якої видно кінець елемента
  const hi = start; // максимальна, за якої видно початок
  if (pos >= lo && pos <= hi) return null;
  if (pos > hi) return lo <= 0 ? 0 : Math.max(0, hi);
  return hi >= max ? max : Math.min(max, Math.max(lo, 0));
}

/**
 * Вліво/вправо — лише в межах свого ряду (вертикальне перекриття), без діагоналей.
 * Вгору/вниз — найближчий ряд у цьому напрямку, у ньому найближчий по горизонталі.
 */
function pick(dir: Dir, from: DOMRect, list: HTMLElement[], cur: HTMLElement): HTMLElement | null {
  const fcx = from.left + from.width / 2;
  const fcy = from.top + from.height / 2;
  type C = { el: HTMLElement; r: DOMRect; p: number };
  const cands: C[] = [];
  for (const el of list) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (dir === "left" || dir === "right") {
      const overlap = Math.min(from.bottom, r.bottom) - Math.max(from.top, r.top);
      if (overlap <= Math.min(from.height, r.height) * 0.3) continue;
      if (dir === "right" ? cx <= fcx : cx >= fcx) continue;
      const p = dir === "right" ? r.left - from.right : from.left - r.right;
      cands.push({ el, r, p: Math.max(0, p) + Math.abs(cy - fcy) * 0.1 });
    } else {
      if (dir === "down" ? cy <= fcy + 1 : cy >= fcy - 1) continue;
      const p = dir === "down" ? r.top - from.bottom : from.top - r.bottom;
      if (p < -from.height / 2) continue;
      cands.push({ el, r, p: Math.max(0, p) });
    }
  }
  if (!cands.length) return null;
  if (dir === "left" || dir === "right") {
    return cands.reduce((a, b) => (b.p < a.p ? b : a)).el;
  }
  // Найближчий ряд: усе, що починається в межах половини висоти найближчого елемента.
  const near = cands.reduce((a, b) => (b.p < a.p ? b : a));
  const tol = near.p + near.r.height / 2;
  let best: C | null = null;
  let bestH = Infinity;
  for (const c of cands) {
    if (c.p > tol) continue;
    const gap = Math.max(0, c.r.left - from.right, from.left - c.r.right);
    const h = gap + Math.abs(c.r.left + c.r.width / 2 - fcx) * 0.01;
    if (h < bestH) {
      bestH = h;
      best = c;
    }
  }
  return best?.el ?? near.el;
}

/** Чи є під елементом вміст, що ще вантажиться (`data-nav-pending`). */
function pendingBelow(cur: HTMLElement, zone: Element | null): boolean {
  return [...(zone ?? document).querySelectorAll("[data-nav-pending]")].some(
    (el) => cur.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
}

export function move(dir: Dir): boolean {
  enterPending = false;
  const scope = activeScope();
  const cur = document.activeElement as HTMLElement | null;
  let list = candidates(scope);
  if (!cur || !cur.hasAttribute("data-nav") || !list.includes(cur)) return focusFirst(scope);

  // Зони діють лише на базовому шарі (без модалок).
  const zone = scope === document ? zoneOf(cur) : null;
  const inSidebar = Boolean(zone?.matches(SIDEBAR));
  if (inSidebar && dir === "down") return focusContent();
  if (zone) list = list.filter((el) => zone.contains(el));

  let best = pick(dir, cur.getBoundingClientRect(), list, cur);

  // «Вгору» з верхнього ряду вмісту — у меню (екран спершу докручується до початку).
  if (zone && !inSidebar && dir === "up" && !best) {
    toEdge(cur, dir);
    return focusSidebar();
  }
  // Нижче ще вантажиться полиця: чекаємо на місці. Інакше екран їхав би в самий низ,
  // а щойно полиця з'явиться — відкочувався б до неї.
  if (!best && dir === "down" && pendingBelow(cur, zone)) return false;
  if (!best) {
    // Верхній/нижній ряд: докручуємо екран до кінця, щоб не лишався обрізаним.
    if (dir === "up" || dir === "down") toEdge(cur, dir);
    return false;
  }

  // Входимо в іншу групу — повертаємось на запам'ятований елемент.
  const curGroup = cur.closest("[data-nav-group]");
  const nextGroup = best.closest("[data-nav-group]");
  if (nextGroup && nextGroup !== curGroup) {
    const remembered = groupMemory.get(nextGroup);
    // Уперше в ряду — на вибраний пункт (поточна озвучка, сезон, серія), якщо він є.
    const chosen = nextGroup.querySelector<HTMLElement>(
      "[data-nav][aria-pressed='true'], [data-nav][aria-current='true'], [data-nav][aria-checked='true']",
    );
    if (remembered && remembered.isConnected && visible(remembered)) best = remembered;
    else if (chosen && visible(chosen)) best = chosen;
  }
  return focusEl(best);
}

/** Курсор у полі вводу на краю тексту — стрілка вже не рухає курсор, а переводить фокус. */
function caretAtEdge(el: HTMLElement, dir: "left" | "right"): boolean {
  if (!(el instanceof HTMLInputElement)) return false;
  try {
    const { selectionStart: a, selectionEnd: b, value } = el;
    if (a === null || b === null || a !== b) return false;
    return dir === "left" ? a === 0 : a === value.length;
  } catch {
    return true; // типи полів без виділення
  }
}

/** Затиснута стрілка: не частіше кроку на стільки мс, інакше фокус тікає далеко вперед від прокрутки. */
const REPEAT_MS = 110;
let lastMove = 0;

function onKeyDown(e: KeyboardEvent): void {
  const a = actionOf(e);
  if (!a) return;

  for (let i = handlers.length - 1; i >= 0; i--) {
    if (handlers[i](a, e) === true) {
      e.preventDefault();
      return;
    }
  }

  const active = document.activeElement as HTMLElement | null;
  // Курсор у полі вводу — рухаємо його, доки не дійде до краю тексту.
  if (isTextField(active) && (a === "left" || a === "right") && !caretAtEdge(active!, a)) return;
  if (a === "up" || a === "down" || a === "left" || a === "right") {
    e.preventDefault();
    const now = performance.now();
    if (e.repeat && now - lastMove < REPEAT_MS) return;
    lastMove = now;
    move(a);
  } else if (a === "ok" && active && active.hasAttribute("data-nav") && !isTextField(active)) {
    e.preventDefault();
    active.click();
  }
}

let installed = false;
export function installNav(): void {
  if (installed) return;
  installed = true;
  window.addEventListener("keydown", onKeyDown);
}

/* ---------- Svelte actions ---------- */

/** Робить елемент фокусованим для пульта. `autofocus` — фокус при появі. */
function focusableAction(node: HTMLElement, opts: { autofocus?: boolean } = {}) {
  node.setAttribute("data-nav", "");
  if (node.tabIndex < 0 && !("disabled" in node)) node.tabIndex = -1;
  if (opts.autofocus) {
    node.setAttribute("data-nav-autofocus", "");
    queueMicrotask(() => {
      // Розділ відкрили з меню через OK — фокус лишається в меню, поки не натиснуть «вниз».
      const a = document.activeElement;
      if (a?.closest(SIDEBAR) && !enterPending && node.closest(CONTENT)) return;
      focusEl(node);
    });
  } else if (!node.closest(SIDEBAR)) {
    // Фокус ніде (екран щойно відкрився чи дані довантажились) — перший елемент
    // вмісту бере його сам. Так фокус не губиться й не падає в меню.
    queueMicrotask(() => {
      const a = document.activeElement;
      if (!node.isConnected) return;
      const idle = !a || a === document.body || (enterPending && Boolean(a.closest(SIDEBAR)));
      if (!idle) return;
      const scope = activeScope();
      if (scope === document ? node.closest(CONTENT) : scope.contains(node)) focusFirst(scope);
    });
  }
  return {
    destroy() {
      if (document.activeElement === node) queueMicrotask(() => focusFirst());
    },
  };
}

/** Шар навігації (модалка/оверлей). Після закриття фокус повертається туди, де був. */
function navScopeAction(node: HTMLElement) {
  const prev = document.activeElement as HTMLElement | null;
  scopes.push(node);
  queueMicrotask(() => focusFirst(node));
  return {
    destroy() {
      const i = scopes.lastIndexOf(node);
      if (i >= 0) scopes.splice(i, 1);
      queueMicrotask(() => {
        if (prev && prev.isConnected && visible(prev)) focusEl(prev);
        else focusFirst();
      });
    },
  };
}

/**
 * Attachments для розмітки: `{@attach focusable()}`, `{@attach focusable(() => ({ autofocus }))}`, `{@attach navScope()}`.
 * Через `fromAction` параметри читаються один раз під час монтування, як у колишніх `use:`.
 */
export const focusable = (opts?: () => { autofocus?: boolean }) => fromAction(focusableAction, opts ?? (() => ({})));
export const navScope = () => fromAction(navScopeAction);
