<script lang="ts">
  import { cover } from "../lib/covers";
  import { WIDE_W } from "../lib/shrink";
  import { focusable } from "../lib/nav/nav";
  import { cardBackdrop } from "../lib/sources/tmdb";
  import Icon from "./Icon.svelte";

  /**
   * Картка 16:9 (як «Продовжити» в Apple TV / Tizen): назва поверх кадру.
   * Кадр — широкий із TMDB, якщо є ключ; інакше — середня смуга постера.
   */
  let {
    title,
    poster,
    subtitle = "",
    rating,
    progress,
    year,
    kind,
    autofocus = false,
    onclick,
  }: {
    title: string;
    poster: string;
    subtitle?: string;
    rating?: string;
    /** 0..1 — смужка перегляду. */
    progress?: number;
    /** Для пошуку широкого кадру в TMDB. */
    year?: string;
    kind?: "movie" | "tv";
    autofocus?: boolean;
    onclick?: () => void;
  } = $props();

  let wide = $state<string | null>(null);
  let failed = $state(false);

  $effect(() => {
    let alive = true;
    void cardBackdrop(title.split("/")[0].trim(), year, kind).then((u) => {
      if (alive) wide = u;
    });
    return () => (alive = false);
  });

  const src = $derived(wide ?? poster);
</script>

<button class="card" {@attach focusable(() => ({ autofocus }))} {onclick} aria-label={title}>
  <span class="frame">
    {#if src && !failed}
      <img
        referrerpolicy="no-referrer"
        class={{ "poster-crop": !wide }}
        {@attach cover(() => src, WIDE_W)}
        alt=""
        decoding="async"
        onerror={() => (failed = true)}
      />
    {/if}
    <span class="shade"></span>
    {#if rating}<span class="rating"><Icon name="star" size={18} fill />{rating}</span>{/if}
    <span class={["text", { "above-bar": progress !== undefined }]}>
      <span class="title">{title}</span>
      {#if subtitle}<span class="sub">{subtitle}</span>{/if}
    </span>
    {#if progress !== undefined}
      <span class="progress"><span style:width="{Math.round(Math.min(1, Math.max(0, progress)) * 100)}%"></span></span>
    {/if}
  </span>
</button>

<style>
  .card {
    flex: none;
    display: block;
    width: var(--wide-w);
    text-align: left;
    scroll-margin: var(--s-6) var(--safe-x);
  }
  .frame {
    position: relative;
    display: block;
    width: var(--wide-w);
    height: var(--wide-h);
    border-radius: var(--r-m);
    overflow: hidden;
    background: var(--surface-2);
    box-shadow: inset 0 0 0 1px var(--glass-line);
    /* Росте здебільшого вгору: знизу часто одразу банер. */
    transform-origin: center 75%;
  }
  /* Без анімації, як у PosterCard: дорого під час прокрутки. */
  .card:focus .frame {
    transform: scale(var(--focus-scale));
    box-shadow: var(--card-ring), var(--shadow-lift);
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* Вертикальний постер у 16:9: беремо верхню третину, де зазвичай обличчя. */
  .poster-crop {
    object-position: center 28%;
  }
  .shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, rgba(8, 11, 19, 0.92) 0%, rgba(8, 11, 19, 0.5) 38%, rgba(8, 11, 19, 0) 65%);
  }
  .rating {
    position: absolute;
    top: var(--s-2);
    left: var(--s-2);
    display: inline-flex;
    align-items: center;
    gap: var(--s-1);
    padding: 2px var(--s-2);
    border-radius: var(--r-s);
    background: var(--scrim);
    color: #ffd166;
    font-size: var(--t-xs);
    font-weight: var(--w-bold);
  }
  .text {
    position: absolute;
    left: var(--s-4);
    right: var(--s-4);
    bottom: var(--s-4);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .title {
    font-size: var(--t-m);
    font-weight: var(--w-bold);
    line-height: var(--lh-tight);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub {
    font-size: var(--t-xs);
    color: var(--text-dim);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .progress {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 6px;
    background: rgba(255, 255, 255, 0.2);
  }
  .progress span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .text.above-bar {
    bottom: var(--s-5);
  }
</style>
