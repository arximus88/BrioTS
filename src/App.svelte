<script lang="ts">
  import { onDestroy, tick } from "svelte";
  import { focusSidebar, onAction } from "./lib/nav/nav";
  import { exitApp } from "./lib/platform/keys";
  import { play } from "./lib/platform/sound";
  import { router } from "./lib/router.svelte";
  import Library from "./screens/Library.svelte";
  import Category from "./screens/Category.svelte";
  import Details from "./screens/Details.svelte";
  import Home from "./screens/Home.svelte";
  import Player from "./screens/Player.svelte";
  import Search from "./screens/Search.svelte";
  import Settings from "./screens/Settings.svelte";
  import Sidebar from "./ui/Sidebar.svelte";

  let exitArmed = $state(false);
  let exitTimer: ReturnType<typeof setTimeout> | undefined;

  // Найнижчий обробник: спрацьовує, коли екрани «Назад» не поглинули.
  // Як у YouTube/Netflix: оверлей → закрити; вміст → бокове меню;
  // меню не на головній → головна; меню на головній → вихід після повторного натискання.
  const off = onAction((a) => {
    if (a === "ok") play("click");
    if (a !== "back") return false;
    if (router.overlays.length) {
      router.close();
      exitArmed = false;
      return true;
    }
    const inSidebar = Boolean(document.activeElement?.closest('[data-nav-zone="sidebar"]'));
    if (!inSidebar && focusSidebar()) {
      exitArmed = false;
      return true;
    }
    if (router.back()) {
      exitArmed = false;
      void tick().then(focusSidebar);
      return true;
    }
    if (exitArmed) {
      exitApp();
      return true;
    }
    exitArmed = true;
    clearTimeout(exitTimer);
    exitTimer = setTimeout(() => (exitArmed = false), 2500);
    return true;
  });
  onDestroy(off);

  function onFocusIn() {
    play("move", 0.35);
  }

  const covered = $derived(router.overlays.length > 0);
</script>

<svelte:document onfocusin={onFocusIn} />

<div class={["base", { covered }]} inert={covered}>
  <Sidebar />
  {#key router.tab}
    {#if router.tab === "home"}
      <Home />
    {:else if router.tab === "search"}
      <Search />
    {:else if router.tab === "library"}
      <Library />
    {:else if router.tab === "settings"}
      <Settings />
    {:else}
      <Category category={router.tab} />
    {/if}
  {/key}
</div>

{#each router.overlays as o, i (o.kind === "player" ? "player" : `d${i}:${o.card.url}`)}
  <div class={["layer", { covered: i < router.overlays.length - 1 }]} inert={i < router.overlays.length - 1}>
    {#if o.kind === "details"}
      <Details card={o.card} />
    {:else}
      <Player req={o.req} />
    {/if}
  </div>
{/each}

{#if exitArmed}
  <div class="toast">Натисніть «Назад» ще раз, щоб вийти</div>
{/if}

<style>
  .base,
  .layer {
    position: absolute;
    inset: 0;
  }
  /* Під відкритим оверлеєм нижній шар не малюємо — економимо GPU ТВ. */
  .covered {
    visibility: hidden;
  }
  .toast {
    position: absolute;
    z-index: 100;
    left: 50%;
    bottom: var(--s-8);
    transform: translateX(-50%);
    padding: var(--s-4) var(--s-6);
    border-radius: var(--r-pill);
    background: rgba(30, 36, 52, 0.92);
    background-image: var(--glass-bg);
    box-shadow: var(--glass-hi), inset 0 0 0 1px var(--glass-line), var(--shadow-pop);
  }
</style>
