<script lang="ts">
  import { categoryFeed, homeFeed, type CatalogQuery, type MediaCard } from "../lib/sources";
  import { contextFrom, kindOf, loadHero, yearOf, type HeroPick } from "../lib/hero";
  import { cardSubtitle, openCard } from "../lib/open";
  import { router } from "../lib/router.svelte";
  import { library } from "../lib/store/library.svelte";
  import Button from "../ui/Button.svelte";
  import FeedRail from "../ui/FeedRail.svelte";
  import Message from "../ui/Message.svelte";
  import MoreCard from "../ui/MoreCard.svelte";
  import PosterCard from "../ui/PosterCard.svelte";
  import WideCard from "../ui/WideCard.svelte";
  import Rail from "../ui/Rail.svelte";
  import Screen from "../ui/Screen.svelte";
  import Spinner from "../ui/Spinner.svelte";

  let feed = $state<MediaCard[]>([]);
  let error = $state("");
  let loading = $state(true);

  async function load() {
    loading = true;
    error = "";
    try {
      feed = await homeFeed();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }
  void load();

  // Банер ранжується окремо (src/lib/hero.ts): історію беремо на момент відкриття екрана.
  let pick = $state<HeroPick | null>(null);
  let heroLoading = $state(true);
  loadHero(contextFrom(library.progress))
    .then((p) => (pick = p))
    .catch(() => (pick = null))
    .finally(() => (heroLoading = false));
  const hero = $derived(pick?.card);
  /** Кадр на весь екран — 1920 px. Цього розміру немає в документації TMDB, тож запасний — 1280 px. */
  let backdropFull = $state(true);
  const watching = $derived(library.continueWatching.slice(0, 20));
  const later = $derived(library.watchLater.slice(0, 20));

  /** Тематичні полиці: вантажаться ліниво, коли до них доходить прокрутка. */
  const RAILS: Array<{ title: string; more: string; q: CatalogQuery }> = [
    { title: "Популярні фільми", more: "Усі популярні фільми", q: { category: "films", sort: "popular" } },
    { title: "Популярні серіали", more: "Усі популярні серіали", q: { category: "series", sort: "popular" } },
    { title: "Топ за рейтингом", more: "Увесь топ фільмів", q: { category: "films", sort: "rating" } },
    { title: "Комедії", more: "Усі комедії", q: { category: "films", genre: "comedy" } },
    { title: "Бойовики", more: "Усі бойовики", q: { category: "films", genre: "action" } },
    { title: "Аніме", more: "Усе аніме", q: { category: "anime" } },
    { title: "Мультфільми для всієї родини", more: "Усі мультфільми", q: { category: "cartoons", sort: "popular" } },
    { title: "Серіали-детективи", more: "Усі детективи", q: { category: "series", genre: "detective" } },
    { title: "Жахи", more: "Усі жахи", q: { category: "films", genre: "horror" } },
    { title: "Фантастика", more: "Уся фантастика", q: { category: "films", genre: "fiction" } },
  ];

  function openAll(q: CatalogQuery) {
    router.openCategory(q.category, { genre: q.genre, year: q.year, sort: q.sort });
  }
</script>

{#snippet continueRail()}
  <Rail title="Продовжити перегляд">
    {#each watching as p, i (p.url)}
      <WideCard
        title={p.title}
        poster={p.poster}
        kind={kindOf(p.entityType) === "series" ? "tv" : kindOf(p.entityType) === "films" ? "movie" : undefined}
        subtitle={p.season > 1 || p.episode > 1 ? `Сезон ${p.season}, серія ${p.episode}` : ""}
        progress={p.durationSec ? p.positionSec / p.durationSec : 0}
        autofocus={i === 0}
        onclick={() => openCard(p)}
      />
    {/each}
  </Rail>
{/snippet}

{#snippet freshRail()}
  <Rail title="Новинки">
    {#each feed.filter((c) => c.url !== hero?.url).slice(0, 24) as c (c.url)}
      {const y = $derived(yearOf(c))}
      <WideCard
        title={c.title}
        poster={c.poster}
        subtitle={cardSubtitle(c)}
        rating={c.rating}
        year={Number.isNaN(y) ? undefined : String(y)}
        kind={kindOf(c.entityType) === "series" ? "tv" : kindOf(c.entityType) === "films" ? "movie" : undefined}
        onclick={() => openCard(c)}
      />
    {/each}
    <MoreCard wide label="Усі новинки фільмів" onclick={() => router.openCategory("films", { sort: "new" })} />
  </Rail>
{/snippet}

<Screen>
  <!--
    Перший екран цілком: кадр банера — тло, внизу поверх нього ряд, з якого зручно почати
    («Продовжити перегляд», а поки нема чого продовжувати — «Новинки»).
    Висота стала, тож нічого не стрибає, коли банер чи каталог довантажуються.
  -->
  <section class="stage">
    <div class="art">
      {#if hero && pick}
        {#if pick.backdrop}
          <img
            referrerpolicy="no-referrer"
            class="backdrop"
            src={backdropFull ? pick.backdrop.replace("/w1280/", "/w1920_and_h1080_multi_faces/") : pick.backdrop}
            alt=""
            onerror={() => (backdropFull = false)}
          />
        {:else if hero.poster}
          <img referrerpolicy="no-referrer" class="hero-poster" src={hero.poster} alt="" />
        {/if}
      {/if}
      <div class="scrim"></div>
    </div>

    <div class="hero-text">
      {#if hero && pick}
        <span class="kicker">{pick.label}</span>
        <h1>{hero.title}</h1>
        <p class="meta">{cardSubtitle(hero)}</p>
        {#if pick.overview}<p class="overview">{pick.overview}</p>{/if}
        <div class="actions" data-nav-group>
          <Button variant="primary" icon="info" onclick={() => openCard(hero)}>Докладніше</Button>
          <Button icon={library.inWatchLater(hero.url) ? "check" : "bookmark"} onclick={() => library.toggleWatchLater(hero)}>
            {library.inWatchLater(hero.url) ? "У списку" : "Дивитися пізніше"}
          </Button>
        </div>
      {/if}
    </div>

    <div class="stage-rail">
      {#if watching.length}
        {@render continueRail()}
      {:else if !loading && !heroLoading && !error}
        {@render freshRail()}
      {/if}
    </div>
  </section>

  <!-- Решта — після банера: інакше перший ряд забирає фокус, поки банер ще ранжується. -->
  {#if later.length && !heroLoading}
    <Rail title="Дивитися пізніше">
      {#each later as b (b.url)}
        <PosterCard title={b.title} poster={b.poster} onclick={() => openCard(b)} />
      {/each}
      {#if library.watchLater.length > later.length}<MoreCard label="Увесь список" onclick={() => router.go("library")} />{/if}
    </Rail>
  {/if}

  {#if loading || heroLoading}
    <div class="center"><Spinner /></div>
  {:else if error}
    <Message title="Каталог не завантажився" text={error}>
      <Button icon="rotateCw" onclick={load}>Спробувати ще</Button>
    </Message>
  {:else}
    {#if watching.length}{@render freshRail()}{/if}

    {#each RAILS as r (r.title)}
      <FeedRail title={r.title} load={() => categoryFeed(r.q)} more={{ label: r.more, onclick: () => openAll(r.q) }} />
    {/each}
  {/if}
  <div class="tail"></div>
</Screen>

<style>
  .stage {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    height: 1080px;
    /* Кадр заходить під верхнє меню: Screen лишає там відступ. */
    margin: -152px 0 var(--s-5);
    background: linear-gradient(110deg, var(--surface-2) 30%, var(--accent-soft));
  }
  /* Кадр із затемненням — окремий шар: зміна фокуса поверх нього його не перемальовує. */
  .art {
    position: absolute;
    inset: 0;
    will-change: transform;
  }
  .backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 25%;
  }
  .scrim {
    position: absolute;
    inset: 0;
    /* Знизу кадр розчиняється в тлі сторінки, зліва затемнений під текстом, зверху — під меню. */
    background:
      linear-gradient(0deg, var(--bg) 0%, rgba(8, 11, 19, 0.82) 24%, rgba(8, 11, 19, 0) 62%),
      linear-gradient(90deg, rgba(8, 11, 19, 0.86) 0%, rgba(8, 11, 19, 0.5) 38%, rgba(8, 11, 19, 0) 68%),
      linear-gradient(180deg, rgba(8, 11, 19, 0.6) 0%, rgba(8, 11, 19, 0) 18%);
  }
  .stage-rail {
    position: relative;
    /* Місце під ряд, поки він вантажиться: текст банера не з'їжджає. */
    min-height: 340px;
    padding-bottom: var(--s-4);
  }
  .hero-text {
    position: relative;
    max-width: 1100px;
    display: flex;
    flex-direction: column;
    gap: var(--s-3);
    padding: 0 var(--safe-x) var(--s-6);
  }
  .kicker {
    color: var(--accent);
    font-size: var(--t-s);
    font-weight: var(--w-bold);
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  h1 {
    font-size: var(--t-hero);
    line-height: var(--lh-tight);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .meta {
    color: var(--text-dim);
  }
  .overview {
    max-width: 760px;
    color: var(--text-dim);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .actions {
    display: flex;
    gap: var(--s-4);
    margin-top: var(--s-4);
  }
  /* Без ключа TMDB широкого кадру нема — тоді праворуч стоїть постер. */
  .hero-poster {
    position: absolute;
    right: var(--safe-x);
    top: 190px;
    width: 320px;
    height: 480px;
    object-fit: cover;
    border-radius: var(--r-m);
    box-shadow:
      0 0 0 1px rgba(255, 255, 255, 0.14),
      var(--shadow-pop);
  }
  .center {
    display: flex;
    justify-content: center;
    padding: var(--s-9);
  }
  .tail {
    height: var(--s-9);
  }
</style>
