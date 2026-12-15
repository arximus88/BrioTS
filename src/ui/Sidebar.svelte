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

  // Пункти меню лише підсвічуються при переміщенні; розділ відкривають OK або «вправо».
  async function open(tab: Tab) {
    if (router.tab !== tab) {
      router.go(tab);
      await tick();
    }
    focusContent();
  }

  $effect(() =>
    onAction((a) => {
      const el = document.activeElement as HTMLElement | null;
      const tab = el?.closest<HTMLElement>(".sidebar [data-tab]")?.dataset.tab as Tab | undefined;
      if (!tab || a !== "right") return false;
      void open(tab);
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
          use:focusable
          onclick={() => open(it.tab)}
        >
          <Icon name={it.icon} size={34} />
          <span class="label">{it.label}</span>
        </button>
      </li>
    {/each}
  </ul>
</nav>

<style>
  .sidebar {
    position: absolute;
    z-index: 10;
    top: 0;
    left: 0;
    bottom: 0;
    width: 112px;
    display: flex;
    flex-direction: column;
    padding: var(--safe-y) var(--s-4);
    background: linear-gradient(90deg, rgba(8, 11, 19, 0.92) 55%, rgba(8, 11, 19, 0));
    transition: width var(--dur) var(--ease);
    overflow: hidden;
  }
  /* Розгорнута панель — скляна плита з бліком, як меню Tizen 2026. */
  .sidebar:focus-within {
    width: 360px;
    background: rgba(16, 21, 33, 0.94);
    background-image: var(--glass-bg);
    box-shadow: inset -1px 0 0 var(--glass-line), 24px 0 60px rgba(0, 0, 0, 0.45);
  }
  .brand {
    display: flex;
    align-items: center;
    height: 64px;
    /* Центр знака на одній осі з іконками пунктів меню. */
    padding-left: 10px;
    color: var(--text);
  }
  .brand svg {
    flex: none;
  }
  ul {
    list-style: none;
    margin: var(--s-6) 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
  }
  .item {
    display: flex;
    align-items: center;
    gap: var(--s-5);
    width: 100%;
    height: 72px;
    padding: 0 23px;
    border-radius: var(--r-m);
    color: var(--text-faint);
    white-space: nowrap;
    transition:
      background-color var(--dur-fast) linear,
      color var(--dur-fast) linear;
  }
  .item.active {
    color: var(--accent);
  }
  /* Активний пункт у розгорнутій панелі — скляна плашка. */
  .sidebar:focus-within .item.active:not(:focus) {
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    box-shadow: var(--glass-hi), inset 0 0 0 1px var(--glass-line);
  }
  .label {
    font-size: var(--t-m);
    font-weight: var(--w-medium);
    opacity: 0;
    transition: opacity var(--dur) var(--ease);
  }
  .sidebar:focus-within .label {
    opacity: 1;
  }
  .item:focus {
    background: var(--accent);
    color: var(--on-accent);
    box-shadow: var(--shadow-lift);
  }
</style>
