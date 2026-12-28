<script lang="ts">
  import type { Snippet } from "svelte";

  let { title, children }: { title?: string; children: Snippet } = $props();
</script>

<section class="rail">
  {#if title}<h2>{title}</h2>{/if}
  <div class="track" data-nav-group>
    {@render children()}
  </div>
</section>

<style>
  .rail {
    display: flex;
    flex-direction: column;
    gap: var(--s-3);
  }
  h2 {
    padding: 0 var(--safe-x);
    font-size: var(--t-l);
    font-weight: var(--w-bold);
  }
  .track {
    display: flex;
    align-items: flex-start;
    gap: var(--s-5);
    /* Запас під збільшення й рамку фокусу */
    padding: var(--s-5) var(--safe-x) var(--s-4);
    overflow-x: auto;
    overflow-y: hidden;
    scroll-behavior: smooth;
    /* Власний шар, як у Screen: гортання ряду й фокус не перемальовують екран під ним. */
    will-change: transform;
  }
</style>
