<script lang="ts">
  import { focusable } from "../lib/nav/nav";
  import Icon from "./Icon.svelte";

  /** Остання плитка полиці: «Усі …» — відкриває повний каталог з тими самими фільтрами. */
  let { label, wide = false, onclick }: { label: string; /** У ряду карток 16:9. */ wide?: boolean; onclick?: () => void } = $props();
</script>

<button class={["more", { wide }]} {@attach focusable()} {onclick}>
  <span class="frame">
    <Icon name="arrowRight" size={48} />
    <span class="label">{label}</span>
  </span>
</button>

<style>
  .more {
    flex: none;
    width: var(--card-w);
    scroll-margin: var(--s-6) var(--safe-x);
  }
  .frame {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s-4);
    height: var(--card-h);
    padding: var(--s-5);
    border-radius: var(--r-m);
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    box-shadow: var(--glass-hi), inset 0 0 0 1px var(--glass-line);
    color: var(--text-dim);
    text-align: center;
    transform-origin: center 85%;
    transition:
      transform var(--dur) var(--ease),
      background-color var(--dur-fast) linear;
  }
  .label {
    font-size: var(--t-m);
    font-weight: var(--w-medium);
    line-height: var(--lh-tight);
  }
  .more:focus .frame {
    background: var(--accent);
    color: var(--on-accent);
    box-shadow: var(--shadow-pop);
    transform: scale(var(--focus-scale));
  }
  .wide {
    width: var(--wide-h);
  }
  .wide .frame {
    height: var(--wide-h);
  }
</style>
