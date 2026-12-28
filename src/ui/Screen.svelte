<script lang="ts">
  import type { Snippet } from "svelte";

  let { title, children }: { title?: string; children: Snippet } = $props();
</script>

<main class="screen" data-nav-zone="content">
  {#if title}<h1>{title}</h1>{/if}
  {@render children()}
</main>

<style>
  .screen {
    position: absolute;
    inset: 0;
    overflow-x: hidden;
    overflow-y: auto;
    /* Під верхньою панеллю меню. */
    padding-top: 152px;
    scroll-padding-top: 152px;
    scroll-behavior: smooth;
    /* Власний шар: тло екрана прозоре, і без цього рушій (DPR 1) на кожному кадрі прокрутки
       малює весь екран заново. На ТВ це секунди. */
    will-change: transform;
  }
  h1 {
    padding: 0 var(--safe-x) var(--s-3);
    font-size: var(--t-2xl);
    font-weight: var(--w-bold);
    line-height: var(--lh-tight);
  }
</style>
