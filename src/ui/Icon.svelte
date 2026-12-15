<script lang="ts" module>
  /** Лічильник для унікальних id градієнтів: кожна іконка носить свій `<linearGradient>` у собі. */
  let gradientSeq = 0;
</script>

<script lang="ts">
  import { ICONS, ICONS_SOLID, type IconName } from "./icons/icons";

  let {
    name,
    size = 32,
    stroke = 2,
    fill = false,
    solid = false,
    gradient,
  }: {
    name: IconName;
    size?: number;
    stroke?: number;
    fill?: boolean;
    /** Заповнений варіант (активний розділ меню), якщо він є; вирізи — кольором `--icon-knock`. */
    solid?: boolean;
    /**
     * Двоколірний градієнт (згори-зліва → донизу-вправо) замість `currentColor`.
     * Діє лише разом із `solid`; вирізи й далі малюються кольором `--icon-knock`.
     */
    gradient?: readonly [string, string];
  } = $props();

  const gradientId = `icon-grad-${++gradientSeq}`;
  const solidRaw = $derived(solid ? ICONS_SOLID[name] : undefined);
  const paint = $derived(solidRaw && gradient ? `url(#${gradientId})` : "currentColor");
  // SVG-заливку градієнтом із CSS не задати, тож `currentColor` у розмітці іконки міняється на посилання.
  const solidSvg = $derived(paint === "currentColor" ? solidRaw : solidRaw?.replaceAll("currentColor", paint));
</script>

<svg
  class="icon"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={solidSvg ? paint : fill ? "currentColor" : "none"}
  stroke={solidSvg ? "none" : "currentColor"}
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#if solidSvg && gradient}
    <!-- userSpaceOnUse: з objectBoundingBox градієнт зникає на рівних лініях (нульова висота рамки). -->
    <defs>
      <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22">
        <stop offset="0" stop-color={gradient[0]} />
        <stop offset="1" stop-color={gradient[1]} />
      </linearGradient>
    </defs>
  {/if}
  {@html solidSvg ?? ICONS[name]}
</svg>

<style>
  .icon {
    flex: none;
    display: block;
  }
</style>
