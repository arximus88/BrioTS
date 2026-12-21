<script lang="ts">
  import type { Snippet } from "svelte";
  import { focusable } from "../lib/nav/nav";
  import Icon from "./Icon.svelte";

  let {
    selected = false,
    autofocus = false,
    removable = false,
    onclick,
    onfocus,
    children,
  }: {
    selected?: boolean;
    autofocus?: boolean;
    /** Активний фільтр: хрестик праворуч, OK прибирає. */
    removable?: boolean;
    onclick?: () => void;
    /** Фокус на чипі (напр. серія: оновити список її озвучок). */
    onfocus?: () => void;
    children: Snippet;
  } = $props();
</script>

<button
  class={["chip", { selected: selected || removable, removable }]}
  aria-pressed={removable ? undefined : selected}
  {@attach focusable(() => ({ autofocus }))}
  {onclick}
  {onfocus}
>
  {@render children()}
  {#if removable}<Icon name="x" size={22} stroke={2.5} />{/if}
</button>

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--s-2);
    height: 52px;
    padding: 0 var(--s-5);
    border-radius: var(--r-pill);
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    color: var(--text-dim);
    font-size: var(--t-s);
    font-weight: var(--w-medium);
    white-space: nowrap;
    box-shadow: var(--glass-hi), inset 0 0 0 1px var(--glass-line);
    transition:
      transform var(--dur) var(--ease),
      background-color var(--dur-fast) linear;
  }
  .removable {
    padding-right: var(--s-4);
  }
  .selected {
    color: var(--text);
    box-shadow: inset 0 0 0 2px var(--accent);
    background: var(--accent-soft);
  }
  .chip:focus {
    background: var(--accent);
    box-shadow: var(--shadow-lift);
    color: var(--on-accent);
    transform: scale(var(--focus-scale));
  }
</style>
