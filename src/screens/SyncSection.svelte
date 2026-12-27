<script lang="ts">
  import { onDestroy } from "svelte";
  import { focusable } from "../lib/nav/nav";
  import { buildJoinQrUri, renderQrSvg } from "../lib/sync/qr";
  import { isServerUrl, sync, type Pairing, type PollResult } from "../lib/sync/sync.svelte";
  import Button from "../ui/Button.svelte";

  /** Блок налаштувань: спільні «Продовжити перегляд» і «Дивитися пізніше» із застосунками KFDX. */
  const POLL_MS = 2500;

  // raw: звичайний $state загорнув би об'єкт у проксі, і порівняння `pairing !== p` нижче завжди було б істинним.
  let pairing = $state.raw<Pairing | null>(null);
  let showCode = $state(false);
  let confirmOff = $state(false);
  let editServer = $state(false);
  let entering = $state(false);
  let starting = $state(false);
  let message = $state("");
  /** Після дії тут кнопки міняються: фокус лишається в цьому блоці, а не стрибає на початок сторінки. */
  let acted = $state(false);
  let box: HTMLElement | undefined = $state();
  let serverDraft = $state(sync.config.serverUrl);
  let codeDraft = $state("");
  let timer: ReturnType<typeof setTimeout> | undefined;

  const hasServer = $derived(isServerUrl(sync.config.serverUrl));
  const when = $derived(
    sync.config.syncedAt
      ? new Date(sync.config.syncedAt).toLocaleString("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
      : "",
  );

  function stopPairing() {
    clearTimeout(timer);
    pairing = null;
  }
  onDestroy(stopPairing);

  async function pair() {
    if (starting) return;
    message = "";
    starting = true;
    try {
      const p = await sync.startPairing();
      pairing = p;
      wait(p);
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    } finally {
      starting = false;
    }
  }

  function wait(p: Pairing) {
    timer = setTimeout(async () => {
      const r: PollResult = await p.poll().catch(() => ({ status: "pending" }));
      if (pairing !== p) return; // скасували, поки чекали на відповідь
      if (r.status === "pending") return wait(p);
      stopPairing();
      if (r.status === "ready") await sync.join(r.code);
      else message = "Код підключення застарів. Спробуйте ще раз.";
    }, POLL_MS);
  }

  async function create() {
    message = "";
    showCode = true;
    await sync.create();
  }

  function submitServer() {
    if (!isServerUrl(serverDraft)) {
      message = "Адреса має починатися з https://";
      return;
    }
    message = "";
    sync.setServer(serverDraft);
    editServer = false;
    if (sync.enabled) void sync.now();
  }

  function submitCode() {
    message = "";
    try {
      void sync.join(codeDraft);
      entering = false;
      codeDraft = "";
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    }
  }

  /** 13 — Enter, 65376 — «Готово» на екранній клавіатурі Samsung. */
  const onEnter = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.keyCode !== 13 && e.keyCode !== 65376) return;
    e.preventDefault();
    fn();
  };
</script>

<svelte:window onkeydowncapture={(e) => (acted ||= e.keyCode === 13 && Boolean(box?.contains(document.activeElement)))} />

<div class="box" bind:this={box}>
<p class="dim">
  «Продовжити перегляд» і «Дивитися пізніше» стають спільними з телефоном і комп'ютером, де встановлено UDX. Сервер
  зберігає їх зашифрованими.
</p>

{#if !hasServer || editServer}
  <div class="row">
    <input
      bind:value={serverDraft}
      type="url"
      placeholder="Адреса сервера: https://…"
      aria-label="Адреса сервера синхронізації"
      autocomplete="off"
      {@attach focusable()}
      onkeydown={onEnter(submitServer)}
    />
    <Button variant="primary" icon="check" onclick={submitServer}>Зберегти</Button>
    {#if editServer}<Button onclick={() => ((editServer = false), (message = ""))}>Скасувати</Button>{/if}
  </div>
{:else if pairing}
  <div class="qr-row">
    <!-- eslint-disable-next-line svelte/no-at-html-tags — SVG малюємо самі -->
    <div class="qr">{@html renderQrSvg(pairing.qrUri, 260)}</div>
    <div class="qr-text">
      <p>На телефоні у UDX відкрийте «Налаштування → Дані → Підключити ТБ / ПК» і наведіть камеру або введіть PIN:</p>
      <p class="code">{pairing.pin}</p>
      <div class="row"><Button autofocus onclick={stopPairing}>Скасувати</Button></div>
    </div>
  </div>
{:else if sync.enabled}
  <p class={["status", { ok: !sync.error }]}>
    {#if sync.error}{sync.error}{:else if when}Увімкнено, востаннє {when}{:else}Увімкнено{/if}
  </p>
  {#if showCode}
    <div class="qr-row">
      <div class="qr">{@html renderQrSvg(buildJoinQrUri(sync.config.code, sync.config.serverUrl), 260)}</div>
      <div class="qr-text">
        <p>Відскануйте в UDX на іншому пристрої або введіть код. Не показуйте його стороннім: він відкриває ваш список.</p>
        <p class="code">{sync.config.code}</p>
      </div>
    </div>
  {/if}
  <div class="row">
    {#if confirmOff}
      <Button variant="primary" autofocus onclick={() => (sync.disable(), (confirmOff = showCode = false))}>Так, вимкнути</Button>
      <Button onclick={() => (confirmOff = false)}>Скасувати</Button>
    {:else}
      <Button icon="rotateCw" autofocus={acted} onclick={() => sync.now()}>{sync.busy ? "Синхронізую…" : "Синхронізувати"}</Button>
      <Button onclick={() => (showCode = !showCode)}>{showCode ? "Сховати код" : "Додати пристрій"}</Button>
      <Button onclick={() => ((editServer = true), (serverDraft = sync.config.serverUrl))}>Змінити сервер</Button>
      <Button onclick={() => (confirmOff = true)}>Вимкнути</Button>
    {/if}
  </div>
{:else if entering}
  <div class="row">
    <input
      bind:value={codeDraft}
      type="text"
      placeholder="XXXX-XXXX-XXXX-XXXX"
      aria-label="Код синхронізації"
      autocomplete="off"
      {@attach focusable(() => ({ autofocus: true }))}
      onkeydown={onEnter(submitCode)}
    />
    <Button variant="primary" icon="check" onclick={submitCode}>Підключити</Button>
    <Button onclick={() => ((entering = false), (message = ""))}>Скасувати</Button>
  </div>
{:else}
  <div class="row">
    <Button autofocus={acted} onclick={pair}>{starting ? "З'єднуюся…" : "Підключити з телефона"}</Button>
    <Button onclick={create}>Створити новий код</Button>
    <Button onclick={() => (entering = true)}>Ввести код</Button>
    <Button onclick={() => ((editServer = true), (serverDraft = sync.config.serverUrl))}>Змінити сервер</Button>
  </div>
{/if}
{#if message}<p class="status">{message}</p>{/if}
</div>

<style>
  .box {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
  }
  .dim {
    color: var(--text-dim);
  }
  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--s-3);
  }
  input {
    flex: 1;
    min-width: 520px;
    height: 64px;
    padding: 0 var(--s-6);
    border: 0;
    border-radius: var(--r-pill);
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    box-shadow: var(--glass-hi), inset 0 0 0 1px var(--glass-line);
    color: var(--text);
    font: inherit;
    outline: none;
  }
  input:focus {
    box-shadow: var(--focus-ring);
  }
  input::placeholder {
    color: var(--text-faint);
  }
  .qr-row {
    display: flex;
    align-items: center;
    gap: var(--s-7);
  }
  .qr {
    flex: none;
    line-height: 0;
  }
  .qr-text {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
  }
  .code {
    font-size: var(--t-2xl);
    font-weight: var(--w-bold);
    letter-spacing: 0.1em;
    color: var(--accent);
  }
  .status {
    color: var(--danger);
  }
  .status.ok {
    color: var(--ok);
  }
</style>
