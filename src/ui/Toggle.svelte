<script lang="ts">
  import { focusable } from "../lib/nav/nav";

  let {
    label,
    hint,
    checked,
    autofocus = false,
    onchange,
  }: { label: string; hint?: string; checked: boolean; autofocus?: boolean; onchange: (v: boolean) => void } =
    $props();
</script>

<button class="row" role="switch" aria-checked={checked} {@attach focusable(() => ({ autofocus }))} onclick={() => onchange(!checked)}>
  <span class="text">
    <span class="label">{label}</span>
    {#if hint}<span class="hint">{hint}</span>{/if}
  </span>
  <span class={["switch", { on: checked }]}><span class="knob"></span></span>
</button>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s-6);
    width: 100%;
    padding: var(--s-4) var(--s-5);
    border-radius: var(--r-m);
    background: var(--surface-1);
    text-align: left;
    transition: background-color var(--dur-fast) linear;
  }
  .row:focus {
    background: var(--surface-3);
    box-shadow: var(--focus-ring);
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: var(--s-1);
  }
  .label {
    font-size: var(--t-m);
  }
  .hint {
    font-size: var(--t-xs);
    color: var(--text-faint);
  }
  .switch {
    flex: none;
    position: relative;
    width: 72px;
    height: 40px;
    border-radius: var(--r-pill);
    /* Вимкнений — порожня «доріжка» з чіткою рамкою, видно і на фокусі. */
    background: rgba(255, 255, 255, 0.1);
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.38);
    transition:
      background-color var(--dur) var(--ease),
      box-shadow var(--dur) var(--ease);
  }
  .switch.on {
    background: var(--accent);
    box-shadow: none;
  }
  .knob {
    position: absolute;
    top: 4px;
    left: 4px;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--text-faint);
    transition:
      transform var(--dur) var(--ease),
      background-color var(--dur) var(--ease);
  }
  .on .knob {
    transform: translateX(32px);
    background: #fff;
  }
</style>
