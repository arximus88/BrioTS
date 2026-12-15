<script lang="ts">
  import { tick } from "svelte";
  import { focusable, focusContent, onAction } from "../lib/nav/nav";
  import { router, type Tab } from "../lib/router.svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons/icons";

  const ITEMS: Array<{ tab: Tab; icon: IconName; label: string }> = [
    { tab: "search", icon: "search", label: "Пошук" },
    { tab: "home", icon: "house", label: "Головна" },
    { tab: "films", icon: "film", label: "Фільми" },
    { tab: "series", icon: "tv", label: "Серіали" },
    { tab: "cartoons", icon: "smile", label: "Мультфільми" },
    { tab: "anime", icon: "sparkles", label: "Аніме" },
    { tab: "library", icon: "bookmark", label: "Моє" },
    { tab: "settings", icon: "settings", label: "Налаштування" },
  ];

  // Пункти меню лише підсвічуються при переміщенні. OK відкриває розділ, а фокус лишається
  // в меню (видно, що відкрилось, і можна йти далі); «вниз» — відкриває й заходить у вміст.
  async function open(tab: Tab, enter: boolean) {
    if (router.tab !== tab) {
      router.go(tab);
      await tick();
    }
    if (enter) focusContent();
  }

  $effect(() =>
    onAction((a) => {
      const el = document.activeElement as HTMLElement | null;
      const tab = el?.closest<HTMLElement>(".sidebar [data-tab]")?.dataset.tab as Tab | undefined;
      if (!tab || a !== "down") return false;
      void open(tab, true);
      return true;
    }),
  );
</script>

<nav class="sidebar" data-nav-zone="sidebar">
  <div class="brand" aria-label="Brio Television Set">
    <svg viewBox="0 0 512 512" width="60" height="60" aria-hidden="true">
      <path d="M186 362 L162 412 M326 362 L350 412" stroke="var(--accent)" stroke-width="30" stroke-linecap="round" />
      <rect x="92" y="112" width="328" height="248" rx="60" fill="none" stroke="var(--accent)" stroke-width="34" />
      <rect x="184" y="156" width="36" height="176" rx="18" fill="currentColor" />
      <circle cx="262" cy="270" r="62" fill="currentColor" />
      <path d="M184 270 H262 V332 H202 A18 18 0 0 1 184 314 Z" fill="currentColor" />
      <path d="M248 244 L248 296 L290 270 Z" fill="var(--bg)" stroke="var(--bg)" stroke-width="8" stroke-linejoin="round" />
    </svg>
  </div>
  <ul>
    {#each ITEMS as it (it.tab)}
      <li>
        <button
          class="item"
          class:active={router.tab === it.tab}
          aria-current={router.tab === it.tab ? "page" : undefined}
          data-tab={it.tab}
          aria-label={it.label}
          use:focusable
          onclick={() => open(it.tab, false)}
        >
          <Icon name={it.icon} size={32} solid={router.tab === it.tab} />
        </button>
        <span class="label" aria-hidden="true">{it.label}</span>
      </li>
    {/each}
  </ul>
</nav>

<style>
  /* Верхня панель у стилі Tizen 2026: знак ліворуч, скляна пігулка з розділами по центру. */
  .sidebar {
    position: absolute;
    z-index: 10;
    top: 0;
    left: 0;
    right: 0;
    height: 168px;
    display: flex;
    align-items: flex-start;
    padding: 40px var(--safe-x) 0;
    /* Вміст прокручується під панель — тихе затемнення згори. */
    background: linear-gradient(180deg, rgba(8, 11, 19, 0.92) 45%, rgba(8, 11, 19, 0));
    pointer-events: none;
  }
  .brand {
    position: absolute;
    left: var(--safe-x);
    top: 44px;
    display: flex;
    align-items: center;
    height: 64px;
    color: var(--text);
  }
  .brand svg {
    flex: none;
  }
  ul {
    list-style: none;
    margin: 0 auto;
    padding: var(--s-2);
    display: flex;
    gap: var(--s-2);
    border-radius: var(--r-pill);
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    box-shadow: var(--glass-hi), inset 0 0 0 1px var(--glass-line), 0 12px 32px rgba(0, 0, 0, 0.35);
    pointer-events: auto;
  }
  li {
    position: relative;
  }
  /* Пункт — круг сталого розміру: ні ширина, ні шрифт не стрибають при переміщенні. */
  .item {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    border-radius: 50%;
    color: var(--text-faint);
    position: relative;
    /* Тло під іконкою (скло пігулки) — ним малюються «вирізи» заповненої іконки. */
    --icon-knock: #2a2f3c;
    transition:
      background-color var(--dur-fast) linear,
      color var(--dur-fast) linear,
      transform var(--dur) var(--ease);
  }
  /* Активний розділ — заповнена акцентна іконка й крапка під нею, без плашки. */
  .item.active {
    color: var(--accent);
  }
  .item.active::after {
    content: "";
    position: absolute;
    bottom: 5px;
    left: 50%;
    width: 6px;
    height: 6px;
    margin-left: -3px;
    border-radius: 50%;
    background: currentColor;
  }
  .item:focus {
    background: var(--accent);
    color: var(--on-accent);
    --icon-knock: var(--accent);
    box-shadow: var(--shadow-lift);
    transform: scale(1.08);
  }
  /* Назва — під пігулкою, лише в пункту з фокусом; на розміри пунктів не впливає. */
  .label {
    position: absolute;
    top: calc(100% + 18px);
    left: 50%;
    transform: translateX(-50%);
    padding: var(--s-1) var(--s-3);
    border-radius: var(--r-pill);
    background: rgba(8, 11, 19, 0.75);
    color: var(--text);
    font-size: var(--t-s);
    font-weight: var(--w-medium);
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--dur) var(--ease);
  }
  li:focus-within .label {
    opacity: 1;
  }
</style>
