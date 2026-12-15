<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<div class="grid">{@render children()}</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(6, var(--card-w));
    justify-content: space-between;
    row-gap: var(--s-7);
    /* Зверху запас під збільшення постера у фокусі (росте вгору) і рамку. */
    padding: var(--s-7) var(--safe-x) var(--s-9);
  }
</style>
