<script lang="ts">
  import { autocomplete, searchCorrected, type MediaCard, type SearchItem } from "../lib/sources";
  import { focusEl, focusable, focusFirst } from "../lib/nav/nav";
  import { cardSubtitle, openCard } from "../lib/open";
  import { library } from "../lib/store/library.svelte";
  import Button from "../ui/Button.svelte";
  import Chip from "../ui/Chip.svelte";
  import Grid from "../ui/Grid.svelte";
  import Icon from "../ui/Icon.svelte";
  import Message from "../ui/Message.svelte";
  import PosterCard from "../ui/PosterCard.svelte";
  import Screen from "../ui/Screen.svelte";
  import Spinner from "../ui/Spinner.svelte";

  let query = $state("");
  let suggestions = $state<SearchItem[]>([]);
  let results = $state<MediaCard[] | null>(null);
  /** Виправлений запит, якщо результати показано для нього, а не для введеного. */
  let corrected = $state("");
  /** Запит, за яким показано результати: видно, що саме дійшло з клавіатури ТВ. */
  let searched = $state("");
  let searching = $state(false);
  let error = $state("");
  let input: HTMLInputElement;
  let bar: HTMLElement;
  /** Після закриття клавіатури — на «Знайти»: фокус не повинен лишатись «ніде». */
  const focusSearchButton = () => focusEl(bar?.querySelector<HTMLElement>("button[data-nav]"));
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function onInput() {
    clearTimeout(timer);
    const q = query.trim();
    if (q.length < 2) {
      suggestions = [];
      return;
    }
    timer = setTimeout(async () => {
      const my = ++seq;
      const s = await autocomplete(q).catch(() => []);
      if (my === seq) suggestions = s;
    }, 400);
  }

  async function run(q: string) {
    const t = q.trim();
    if (!t) return;
    query = t;
    clearTimeout(timer);
    suggestions = [];
    const my = ++seq;
    searching = true;
    error = "";
    results = null;
    corrected = "";
    searched = t;
    library.rememberSearch(t);
    input?.blur();
    try {
      const r = await searchCorrected(t);
      if (my !== seq) return;
      results = r.cards;
      corrected = r.correctedQuery ?? "";
      queueMicrotask(() => focusFirst(document.querySelector(".results") ?? document));
    } catch (e) {
      if (my === seq) error = e instanceof Error ? e.message : String(e);
    } finally {
      if (my === seq) {
        searching = false;
        queueMicrotask(() => {
          if (document.activeElement === document.body) focusSearchButton();
        });
      }
    }
  }

  /*
   * Екранна клавіатура Samsung тримає останнє слово в «композиції» (підказки T9), і keydown
   * «Готово» приходить раніше, ніж це слово потрапляє в поле. Тому шукаємо не одразу, а коли
   * композиція завершилась, і беремо текст прямо з поля, а не з `query` (там може бути старий).
   */
  let composing = false;
  let submitPending = false;
  let submitTimer: ReturnType<typeof setTimeout> | undefined;

  function submit() {
    clearTimeout(submitTimer);
    submitPending = false;
    void run(input?.value ?? query);
  }

  function requestSubmit(e: KeyboardEvent) {
    submitPending = true;
    clearTimeout(submitTimer);
    // compositionend зазвичай приходить одразу; таймер — на випадок, якщо його не буде.
    submitTimer = setTimeout(submit, composing || e.isComposing ? 400 : 60);
  }

  function onCompositionEnd() {
    composing = false;
    if (submitPending) setTimeout(submit, 0);
  }

  function onKeydown(e: KeyboardEvent) {
    // 13 — Enter, 65376 — «Готово» на екранній клавіатурі Samsung, 65385 — «Скасувати».
    if (e.keyCode === 13 || e.keyCode === 65376) {
      e.preventDefault();
      requestSubmit(e);
    } else if (e.keyCode === 65385) {
      input.blur();
      focusSearchButton();
    }
  }
</script>

<Screen title="Пошук">
  <div class="bar" bind:this={bar}>
    <label class="field">
      <Icon name="search" size={32} />
      <input
        bind:this={input}
        bind:value={query}
        type="search"
        placeholder="Назва фільму, серіалу чи аніме"
        autocomplete="off"
        {@attach focusable(() => ({ autofocus: true }))}
        oninput={onInput}
        onkeydown={onKeydown}
        oncompositionstart={() => (composing = true)}
        oncompositionend={onCompositionEnd}
      />
    </label>
    <Button variant="primary" icon="search" onclick={() => run(input?.value ?? query)}>Знайти</Button>
  </div>

  {#if suggestions.length}
    <div class="chips" data-nav-group>
      {#each suggestions as s (s.url)}
        <Chip onclick={() => run(s.title)}>{s.title}{s.year ? ` (${s.year})` : ""}</Chip>
      {/each}
    </div>
  {:else if !results && !searching && library.searches.length}
    <div class="chips" data-nav-group>
      <span class="caption"><Icon name="history" size={26} /> Нещодавно</span>
      {#each library.searches as s (s)}
        <Chip onclick={() => run(s)}>{s}</Chip>
      {/each}
      <Button variant="ghost" icon="trash2" label="Очистити історію пошуку" onclick={() => library.clearSearches()} />
    </div>
  {/if}

  {#if searching}
    <div class="center"><Spinner /></div>
  {:else if error}
    <Message title="Пошук не вдався" text={error} />
  {:else if results}
    {#if results.length}
      <p class="corrected">
        {#if corrected}Показано результати для «{corrected}» (шукали «{searched}»){:else}Результати за запитом «{searched}»{/if}
      </p>
      <div class="results">
        <Grid>
          {#each results as c (c.url)}
            <PosterCard title={c.title} poster={c.poster} subtitle={cardSubtitle(c)} rating={c.rating} onclick={() => openCard(c)} />
          {/each}
        </Grid>
      </div>
    {:else}
      <Message icon="search" title="За запитом «{searched}» нічого не знайдено" text="Спробуйте іншу назву або оригінальну англійською." />
    {/if}
  {/if}
</Screen>

<style>
  .bar {
    display: flex;
    gap: var(--s-4);
    padding: var(--s-4) var(--safe-x);
  }
  .field {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--s-4);
    /* Висота як у кнопки «Знайти». */
    height: 64px;
    padding: 0 var(--s-5);
    border-radius: var(--r-pill);
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    box-shadow: var(--glass-hi), inset 0 0 0 1px var(--glass-line);
    color: var(--text-faint);
  }
  .field:focus-within {
    box-shadow: var(--focus-ring);
    color: var(--text);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    background: none;
    color: var(--text);
    font: inherit;
    font-size: var(--t-l);
    outline: none;
  }
  input::placeholder {
    color: var(--text-faint);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s-3);
    padding: var(--s-4) var(--safe-x);
  }
  .caption {
    display: inline-flex;
    align-items: center;
    gap: var(--s-2);
    color: var(--text-faint);
    font-size: var(--t-s);
    margin-right: var(--s-2);
  }
  .corrected {
    margin: 0;
    padding: 0 var(--safe-x) var(--s-3);
    color: var(--text-faint);
    font-size: var(--t-s);
  }
  .center {
    display: flex;
    justify-content: center;
    padding: var(--s-9);
  }
</style>
