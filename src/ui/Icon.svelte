<script lang="ts">
  import { ICONS, ICONS_SOLID, type IconName } from "./icons/icons";

  let {
    name,
    size = 32,
    stroke = 2,
    fill = false,
    solid = false,
  }: {
    name: IconName;
    size?: number;
    stroke?: number;
    fill?: boolean;
    /** Заповнений варіант (активний розділ меню), якщо він є; вирізи — кольором `--icon-knock`. */
    solid?: boolean;
  } = $props();

  const solidSvg = $derived(solid ? ICONS_SOLID[name] : undefined);
</script>

<svg
  class="icon"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={fill || solidSvg ? "currentColor" : "none"}
  stroke={solidSvg ? "none" : "currentColor"}
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {@html solidSvg ?? ICONS[name]}
</svg>

<style>
  .icon {
    flex: none;
    display: block;
  }
</style>
