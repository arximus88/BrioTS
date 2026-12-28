<script lang="ts">
  import { availableKeys, details as loadDetails, type MediaDetails } from "../lib/sources";
  import type { Category, MediaCard } from "../lib/sources/types";
  import { genreFromText, genresFor, type GenreId } from "../lib/sources/genres";
  import { navScope } from "../lib/nav/nav";
  import { cardSubtitle, openCard } from "../lib/open";
  import { router } from "../lib/router.svelte";
  import { library } from "../lib/store/library.svelte";
  import Button from "../ui/Button.svelte";
  import Chip from "../ui/Chip.svelte";
  import Icon from "../ui/Icon.svelte";
  import Message from "../ui/Message.svelte";
  import PosterCard from "../ui/PosterCard.svelte";
  import Rail from "../ui/Rail.svelte";
  import Spinner from "../ui/Spinner.svelte";

  type CardLike = Pick<MediaCard, "url" | "title" | "poster" | "source" | "entityType" | "altUrls">;
  let { card }: { card: CardLike } = $props();

  let d = $state<MediaDetails | null>(null);
  let error = $state("");
  let keys = $state<Set<string>>(new Set());
  let translatorId = $state("");
  let season = $state(1);
  /** Серія, на якій зараз фокус чи яку обрано: під неї показуємо озвучки. */
  let epSel = $state(1);
  /** Широкий кадр (eneyida `…_w.jpg`) — фон сторінки, а не постер. */
  let backdropReady = $state(false);

  const num = (s: string | undefined, fb = 1) => {
    const n = parseInt(s ?? "", 10);
    return Number.isFinite(n) && n > 0 ? n : fb;
  };

  async function load() {
    error = "";
    d = null;
    try {
      const res = await loadDetails(card.url, card.altUrls);
      const p = library.progressFor(card.url);
      translatorId =
        (p?.translatorId && res.translators.some((t) => t.id === p.translatorId) ? p.translatorId : undefined) ??
        res.translators.find((t) => t.isActive)?.id ??
        res.translators[0]?.id ??
        "";
      keys = availableKeys(card.url);
      d = res;
      season = p?.season ?? seasonNums[0] ?? 1;
      epSel = p && p.season === season ? p.episode : (episodes[0]?.n ?? 1);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  void load();

  const isSeriesRaw = $derived(Boolean(d && (d.seasons.length || d.episodes.length > 1)));
  const isSeries = $derived(isSeriesRaw || new Set([...keys].map((k) => k.slice(k.indexOf("|") + 1))).size > 1);
  const progress = $derived(library.progressFor(card.url));
  const bookmarked = $derived(library.isBookmarked(card.url));

  /** Розібрані ключі потоків `<tid>|<s>|<e>` усіх джерел. */
  const parsedKeys = $derived([...keys].map((k) => k.split("|")).map(([t, s, e]) => ({ t, s: num(s), e: num(e) })));
  /** Озвучки, про серії яких кеш щось знає (решта «ліниві» — вважаємо, що мають усе). */
  const knownVoices = $derived(new Set(parsedKeys.map((k) => k.t)));

  /** Сезони з усіх джерел і всіх озвучок. */
  const seasonNums = $derived.by(() => {
    if (!d) return [];
    const set = new Set([...d.seasons.map((x) => num(x.id)), ...d.episodes.map((e) => num(e.seasonId))]);
    if (isSeriesRaw) for (const k of parsedKeys) set.add(k.s);
    return [...set].sort((a, b) => a - b);
  });
  const seasonTitle = (n: number) => d?.seasons.find((x) => num(x.id) === n)?.title || `${n} сезон`;

  /** Усі серії сезону — з будь-якої озвучки будь-якого джерела. */
  const episodes = $derived.by(() => {
    if (!d) return [];
    const titles = new Map<number, string>();
    for (const e of d.episodes) if (num(e.seasonId) === season) titles.set(num(e.episodeId), e.title);
    for (const k of parsedKeys) if (k.s === season && !titles.has(k.e)) titles.set(k.e, "");
    return [...titles].map(([n, title]) => ({ n, title: title || `Серія ${n}` })).sort((a, b) => a.n - b.n);
  });

  const hasEpisode = (tid: string, s: number, e: number) => !knownVoices.has(tid) || keys.has(`${tid}|${s}|${e}`);
  /** Озвучки, у яких є обрана серія. */
  const voices = $derived(d ? d.translators.filter((t) => !isSeries || hasEpisode(t.id, season, epSel)) : []);
  /** Якою озвучкою гратиме серія: обраною, якщо вона її має, інакше першою, що має. */
  function voiceFor(s: number, e: number): string {
    if (!d) return translatorId;
    if (!isSeries || hasEpisode(translatorId, s, e)) return translatorId;
    return d.translators.find((t) => hasEpisode(t.id, s, e))?.id ?? translatorId;
  }
  const effectiveVoice = $derived(voiceFor(season, epSel));

  function selectSeason(n: number) {
    season = n;
    epSel = progress && progress.season === n ? progress.episode : (episodes[0]?.n ?? 1);
  }

  /** OK на озвучці: запам'ятати її й увімкнути обрану серію (для фільму — фільм). */
  function pickVoice(id: string) {
    translatorId = id;
    const resumeHere = progress && progress.season === season && progress.episode === epSel && progress.translatorId === id;
    play(isSeries ? epSel : undefined, resumeHere ? progress!.positionSec : 0);
  }

  function onBackdrop(e: Event) {
    const img = e.currentTarget as HTMLImageElement;
    backdropReady = img.naturalWidth > img.naturalHeight;
  }

  const posterSrc = $derived(d ? d.poster || card.poster || d.highResPoster || "" : "");
  const backdropSrc = $derived(d?.highResPoster && d.highResPoster !== posterSrc ? d.highResPoster : "");

  const isGenreKey = (k: string) => /жанр/i.test(k);
  const facts = $derived(d ? d.infoTable.filter(([k, v]) => k && v && !isGenreKey(k)).slice(0, 5) : []);

  /** Категорія тайтлу — у неї ведуть клікабельні жанри. */
  const category = $derived.by<Category>(() => {
    const t = `${card.entityType} ${card.url}`.toLowerCase();
    if (card.source === "anitube" || card.source === "animeon" || /аніме|anime/.test(t)) return "anime";
    if (/мульт|cartoon/.test(t)) return "cartoons";
    return isSeries ? "series" : "films";
  });

  /** Жанри зі сторінки, які вміє фільтрувати каталог цієї категорії. */
  const genres = $derived.by<Array<{ id: GenreId; label: string }>>(() => {
    const raw = d?.infoTable.find(([k]) => isGenreKey(k))?.[1] ?? "";
    const known = new Set(genresFor(category).map((g) => g.id));
    const out: Array<{ id: GenreId; label: string }> = [];
    for (const part of raw.split(/[,/|·]/)) {
      const label = part.trim();
      const id = genreFromText(label);
      if (id && known.has(id) && !out.some((g) => g.id === id)) out.push({ id, label: label[0].toUpperCase() + label.slice(1) });
    }
    return out.slice(0, 6);
  });

  function openGenre(id: GenreId) {
    router.openCategory(category, { genre: id });
  }

  function play(ep?: number, startSec = 0) {
    if (!d) return;
    const e = isSeries ? (ep ?? episodes[0]?.n ?? 1) : 1;
    const s = isSeries ? season : 1;
    const tid = voiceFor(s, e);
    router.open({
      kind: "player",
      req: {
        url: card.url,
        title: d.title,
        poster: d.poster || card.poster,
        backdrop: backdropReady ? backdropSrc : undefined,
        source: card.source,
        entityType: card.entityType,
        isSeries,
        translatorId: tid,
        season: s,
        episode: e,
        startSec,
        meta: { translators: d.translators, seasons: d.seasons, episodes: d.episodes },
      },
    });
  }

  /** Озвучка зі збереженого перегляду, якщо вона тут є: запис міг прийти з іншого пристрою. */
  function savedVoice(): string {
    const id = progress?.translatorId;
    return id && d?.translators.some((t) => t.id === id) ? id : translatorId;
  }

  /** «З початку»: для серіалу — поточна серія з нуля, а не перша серія сезону. */
  function restart() {
    if (!progress || !isSeries) return play();
    translatorId = savedVoice();
    season = progress.season;
    play(progress.episode, 0);
  }

  function resume() {
    if (!progress) return play();
    translatorId = savedVoice();
    season = progress.season;
    play(progress.episode, progress.positionSec);
  }

  function toggleBookmark() {
    library.toggleBookmark({ ...card, title: d?.title ?? card.title, poster: d?.poster || card.poster });
  }
</script>

<div class="details" {@attach navScope()}>
  {#if error}
    <Message title="Не вдалося відкрити" text={error}>
      <Button icon="rotateCw" autofocus onclick={load}>Спробувати ще</Button>
      <Button icon="chevronLeft" onclick={() => router.close()}>Назад</Button>
    </Message>
  {:else if !d}
    <div class="loading">
      <h1>{card.title}</h1>
      <Spinner />
    </div>
  {:else}
    {#if backdropSrc}
      <img
        referrerpolicy="no-referrer"
        class={["backdrop", { ready: backdropReady }]}
        src={backdropSrc}
        alt=""
        onload={onBackdrop}
      />
      <div class="backdrop-scrim"></div>
    {/if}
    <div class="scroll">
      <header class={["head", { "on-backdrop": backdropReady }]}>
        <img referrerpolicy="no-referrer" class="poster" src={posterSrc} alt="" />
        <div class="info">
          <h1>{d.title}</h1>
          {#if d.origTitle}<p class="orig">{d.origTitle}</p>{/if}
          <div class="badges">
            {#if d.imdbRating}<span class="badge imdb"><Icon name="star" size={20} fill />IMDb {d.imdbRating}</span>{/if}
            {#if isSeries}<span class="badge">{d.seasons.length || 1} сез.</span>{/if}
          </div>
          <div class="actions">
            {#if progress && progress.positionSec > 5}
              <Button variant="primary" icon="play" autofocus onclick={resume}>
                Продовжити{isSeries ? ` · S${progress.season}E${progress.episode}` : ""}
              </Button>
              <Button icon="rotateCcw" onclick={restart}>{isSeries ? "Серію з початку" : "З початку"}</Button>
            {:else}
              <Button variant="primary" icon="play" autofocus disabled={!translatorId} onclick={() => play()}>Дивитись</Button>
            {/if}
            <Button icon={bookmarked ? "check" : "bookmark"} onclick={toggleBookmark}>
              {bookmarked ? "У списку «Пізніше»" : "Дивитися пізніше"}
            </Button>
          </div>
          {#if !d.translators.length}
            <p class="warn">Жодне джерело не віддало потоків для цього тайтлу.</p>
          {/if}
          {#if d.description}<p class="desc">{d.description}</p>{/if}
          {#if genres.length}
            <div class="genres" data-nav-group>
              {#each genres as g (g.id)}
                <Chip onclick={() => openGenre(g.id)}>{g.label}</Chip>
              {/each}
            </div>
          {/if}
          {#if facts.length}
            <dl class="facts">
              {#each facts as [k, v] (k)}
                <dt>{k}</dt>
                <dd>{v}</dd>
              {/each}
            </dl>
          {/if}
        </div>
      </header>

      {#if isSeries}
        {#if seasonNums.length > 1}
          <section class="block">
            <h2>Сезон</h2>
            <div class="chips" data-nav-group>
              {#each seasonNums as n (n)}
                <Chip selected={n === season} onclick={() => selectSeason(n)}>{seasonTitle(n)}</Chip>
              {/each}
            </div>
          </section>
        {/if}
        <section class="block episodes">
          <h2><Icon name="listVideo" size={28} /> Серії</h2>
          <div class="chips" data-nav-group>
            {#each episodes as e (e.n)}
              {const current = $derived(progress && progress.season === season && progress.episode === e.n)}
              <Chip
                selected={e.n === epSel}
                onfocus={() => (epSel = e.n)}
                onclick={() => play(e.n, current && voiceFor(season, e.n) === progress!.translatorId ? progress!.positionSec : 0)}
              >
                {e.title}{#if current}<span class="dot" aria-label="ви тут"></span>{/if}
              </Chip>
            {/each}
          </div>
        </section>
      {/if}

      {#if voices.length > 1 || (isSeries && voices.length && d.translators.length > 1)}
        <section class="block">
          <h2>
            <Icon name="languages" size={28} /> Озвучка
            {#if isSeries}<span class="sub">для серії {epSel} · {voices.length} з {d.translators.length}</span>{/if}
          </h2>
          <div class="chips" data-nav-group>
            {#each voices as t (t.id)}
              <Chip selected={t.id === effectiveVoice} onclick={() => pickVoice(t.id)}>{t.name}</Chip>
            {/each}
          </div>
        </section>
      {/if}

      {#if d.related.length}
        <Rail title="Схоже">
          {#each d.related as c (c.url)}
            <PosterCard title={c.title} poster={c.poster} subtitle={cardSubtitle(c)} onclick={() => openCard(c)} />
          {/each}
        </Rail>
      {/if}
      <div class="tail"></div>
    </div>
  {/if}
</div>

<style>
  .details {
    position: absolute;
    inset: 0;
    z-index: 20;
    background: var(--aurora), var(--bg);
    overflow: hidden;
  }
  /* Широкий кадр як фон: без blur (дорого на ТВ) — лише затемнення градієнтами. */
  .backdrop {
    position: absolute;
    top: 0;
    right: 0;
    width: 1440px;
    height: 810px;
    object-fit: cover;
    opacity: 0;
    transition: opacity var(--dur-slow) var(--ease);
  }
  .backdrop.ready {
    opacity: 0.45;
  }
  .backdrop-scrim {
    position: absolute;
    top: 0;
    right: 0;
    width: 1440px;
    height: 810px;
    background:
      linear-gradient(90deg, var(--bg) 0%, rgba(8, 11, 19, 0.6) 35%, rgba(8, 11, 19, 0) 70%),
      linear-gradient(0deg, var(--bg) 0%, rgba(8, 11, 19, 0) 45%);
  }
  .loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s-6);
    height: 100%;
  }
  .scroll {
    position: relative;
    height: 100%;
    overflow-y: auto;
    scroll-behavior: smooth;
    will-change: transform; /* власний шар, див. ui/Screen.svelte */
    /* Фокус біля краю не впирається в нього: scrollIntoView враховує scroll-padding. */
    scroll-padding: var(--s-8) 0 var(--s-9);
  }
  .head {
    display: flex;
    gap: var(--s-7);
    padding: var(--safe-y) var(--safe-x) var(--s-6);
    background: linear-gradient(180deg, var(--accent-soft), rgba(8, 11, 19, 0) 70%);
  }
  .head.on-backdrop {
    background: none;
  }
  .poster {
    flex: none;
    width: 400px;
    height: 600px;
    object-fit: cover;
    border-radius: var(--r-l);
    background: var(--surface-2);
    box-shadow: var(--shadow-pop);
  }
  .info {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
    min-width: 0;
  }
  h1 {
    font-size: var(--t-2xl);
    line-height: var(--lh-tight);
  }
  .orig {
    margin-top: calc(-1 * var(--s-2));
    color: var(--text-faint);
    font-size: var(--t-l);
  }
  .badges {
    display: flex;
    gap: var(--s-3);
  }
  .badge {
    display: inline-flex;
    align-items: center;
    gap: var(--s-1);
    padding: var(--s-1) var(--s-3);
    border-radius: var(--r-s);
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    box-shadow: inset 0 0 0 1px var(--glass-line);
    font-size: var(--t-s);
    font-weight: var(--w-bold);
  }
  .imdb {
    color: #ffd166;
  }
  .desc {
    max-width: 1100px;
    color: var(--text-dim);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .facts {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--s-1) var(--s-5);
    margin: 0;
    font-size: var(--t-s);
  }
  dt {
    color: var(--text-faint);
  }
  dd {
    margin: 0;
    color: var(--text-dim);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .actions {
    display: flex;
    gap: var(--s-4);
    margin: var(--s-3) 0 var(--s-2);
  }
  .genres {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-3);
  }
  .warn {
    color: var(--danger);
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--s-3);
    padding: var(--s-4) var(--safe-x);
  }
  h2 {
    display: flex;
    align-items: center;
    gap: var(--s-3);
    font-size: var(--t-l);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-3);
    padding: var(--s-2) 0;
  }
  .sub {
    color: var(--text-faint);
    font-size: var(--t-s);
    font-weight: var(--w-medium);
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: currentColor;
  }
  .tail {
    height: var(--s-9);
  }
</style>
