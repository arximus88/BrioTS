<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { onDestroy, onMount } from "svelte";
  import { availableKeys, stream, type StreamData } from "../lib/sources";
  import type { Translator } from "../lib/sources/types";
  import { focusEl, focusable, navScope, onAction } from "../lib/nav/nav";
  import { createPlayer, hasAvPlay, type AspectMode, type Player, type PlayerState } from "../lib/platform/player";
  import { router, type PlayRequest } from "../lib/router.svelte";
  import { library } from "../lib/store/library.svelte";
  import Button from "../ui/Button.svelte";
  import Icon from "../ui/Icon.svelte";
  import type { IconName } from "../ui/icons/icons";
  import Spinner from "../ui/Spinner.svelte";

  let { req }: { req: PlayRequest } = $props();

  type Ep = { season: number; episode: number };
  type Menu = "root" | "voice" | "quality" | "speed" | "aspect" | null;

  /** За скільки секунд до кінця серії показувати картку «Наступна серія». */
  const UP_NEXT_SEC = 20;

  const avplay = hasAvPlay();
  let video = $state<HTMLVideoElement | null>(null);
  let player: Player | null = null;
  let railEl = $state<HTMLElement | null>(null);

  // Початкові значення беруться з запиту один раз: далі озвучку й серію міняє сам плеєр.
  const initial = (() => ({ tid: req.translatorId, meta: req.meta, thumb: req.backdrop || req.poster }))();
  let translatorId = $state(initial.tid);
  let episode = $state<Ep>({ season: 1, episode: 1 });
  let data = $state<StreamData | null>(null);
  let quality = $state("");
  let pstate = $state<PlayerState>("idle");
  let error = $state("");
  let cur = $state(0);
  let dur = $state(0);
  let osd = $state(true);
  let pendingSeek = $state<number | null>(null);
  let aspect = $state<AspectMode>("fit");
  let speed = $state(1);
  let speeds = $state<readonly number[]>([1]);
  let menu = $state<Menu>(null);
  let railFocus = $state(false);
  let upNextDismissed = $state(false);
  /** Рядок кореневого меню, з якого відкрили підменю: «Назад» повертає на нього. */
  let returnRow: Menu = null;
  let keys = $state<Set<string>>(new Set());
  let toast = $state("");

  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let seekTimer: ReturnType<typeof setTimeout> | undefined;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let saveTimer: ReturnType<typeof setInterval> | undefined;
  /** Номер запуску: відповідь застарілого stream() не перезаписує новий вибір. */
  let startSeq = 0;

  const isSeries = $derived(req.isSeries);
  const shownTime = $derived(pendingSeek ?? cur);
  const playing = $derived(pstate === "playing" || pstate === "buffering");

  const num = (s: string | undefined) => {
    const n = parseInt(s ?? "", 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  };

  /** Озвучки з деталей; без них — лише поточна (назву взяти нізвідки). */
  const translators = $derived<Translator[]>(
    initial.meta?.translators.length
      ? initial.meta.translators
      : [{ id: initial.tid, name: "Поточна", isActive: true, isPremium: false }],
  );
  const translatorName = $derived(translators.find((t) => t.id === translatorId)?.name ?? "");

  /** Серії озвучки за кешем потоків; якщо про неї нічого не відомо — з деталей. */
  function episodesOf(tid: string): Ep[] {
    const out: Ep[] = [];
    for (const k of keys) {
      const [t, s, e] = k.split("|");
      if (t === tid) out.push({ season: num(s), episode: num(e) });
    }
    if (!out.length) for (const e of initial.meta?.episodes ?? []) out.push({ season: num(e.seasonId), episode: num(e.episodeId) });
    return out.sort((a, b) => a.season - b.season || a.episode - b.episode);
  }

  const epList = $derived(isSeries ? episodesOf(translatorId) : []);
  const multiSeason = $derived(new Set(epList.map((e) => e.season)).size > 1);
  const epIndex = $derived(epList.findIndex((e) => e.season === episode.season && e.episode === episode.episode));
  const nextEp = $derived<Ep | null>(epIndex >= 0 ? (epList[epIndex + 1] ?? null) : null);
  const prevEp = $derived<Ep | null>(epIndex > 0 ? epList[epIndex - 1] : null);
  const hasRail = $derived(isSeries && epList.length > 1);

  const remaining = $derived(dur ? Math.max(0, Math.ceil(dur - shownTime)) : Infinity);
  const upNext = $derived(
    Boolean(nextEp) && !error && !menu && !upNextDismissed && pstate !== "loading" && dur > 120 && remaining <= UP_NEXT_SEC,
  );

  const isCurrent = (e: Ep) => e.season === episode.season && e.episode === episode.episode;

  function epTitle(e: Ep): string {
    const t = initial.meta?.episodes.find((x) => num(x.seasonId) === e.season && num(x.episodeId) === e.episode)?.title;
    return t || `Серія ${e.episode}`;
  }

  function fmt(sec: number): string {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }

  function speedLabel(r: number): string {
    return r === 1 ? "Звичайна" : `${String(r).replace(".", ",")}×`;
  }

  function pickUrl(d: StreamData, label: string): string | null {
    const q = d.qualities.find((x) => x.label === label) ?? d.qualities[d.qualities.length - 1];
    // HLS стартує швидше й не тягне монолітний MP4 у пам'ять.
    return q ? (q.hlsUrl ?? q.mp4Url ?? null) : null;
  }

  function showToast(text: string) {
    toast = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = ""), 4000);
  }

  const playBtn = () => document.querySelector<HTMLElement>(".player .ctl.play");
  const scrubEl = () => document.querySelector<HTMLElement>(".player .scrub");

  function hideOsd() {
    osd = false;
    // Наступного разу OSD відкривається з фокусом на «Пауза», а не в ряду серій.
    if (railFocus) focusEl(playBtn());
  }

  function bumpOsd() {
    osd = true;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      // Не ховаємо, поки людина перемотує чи гортає серії.
      if (pstate === "playing" && !menu && pendingSeek === null && !railFocus) hideOsd();
    }, 5000);
  }

  function saveProgress() {
    if (cur < 5 || !dur) return;
    library.saveProgress({
      url: req.url,
      title: req.title,
      poster: req.poster,
      source: req.source,
      entityType: req.entityType,
      translatorId,
      season: episode.season,
      episode: episode.episode,
      positionSec: cur,
      durationSec: dur,
      isSeries,
    });
  }

  /** Інші озвучки, у яких є ця серія (порядок — як у деталях). */
  function fallbackTranslators(tid: string, season: number, ep: number): Translator[] {
    return translators.filter((t) => t.id !== tid && keys.has(`${t.id}|${season}|${ep}`));
  }

  async function start(season: number, ep: number, startSec: number, tid = translatorId) {
    const seq = ++startSeq;
    saveProgress();
    episode = { season, episode: ep };
    translatorId = tid;
    error = "";
    data = null;
    cur = 0;
    dur = 0;
    upNextDismissed = false;
    pstate = "loading";
    try {
      let d: StreamData;
      try {
        d = await stream(req.url, tid, season, ep);
      } catch (e) {
        // Цієї серії немає (чи не віддалась) в обраній озвучці — пробуємо інші, де вона є.
        let found: { d: StreamData; t: Translator } | null = null;
        for (const t of fallbackTranslators(tid, season, ep)) {
          try {
            found = { d: await stream(req.url, t.id, season, ep), t };
            break;
          } catch {
            /* наступна */
          }
          if (seq !== startSeq) return;
        }
        if (!found) throw e;
        d = found.d;
        translatorId = found.t.id;
        showToast(`Озвучку змінено на «${found.t.name}»`);
      }
      if (seq !== startSeq) return;
      keys = availableKeys(req.url);
      data = d;
      quality = quality && d.qualities.some((q) => q.label === quality) ? quality : d.defaultQuality;
      const url = pickUrl(d, quality);
      if (!url) throw new Error("Джерело не віддало посилання на відео");
      await player!.load(url, startSec);
    } catch (e) {
      if (seq !== startSeq) return;
      pstate = "error";
      error = e instanceof Error ? e.message : String(e);
    }
    bumpOsd();
  }

  function goEp(e: Ep | null) {
    if (e) void start(e.season, e.episode, 0);
  }

  function pickEpisode(e: Ep) {
    if (isCurrent(e) && !error) return bumpOsd();
    focusEl(playBtn());
    void start(e.season, e.episode, 0);
  }

  function toggle() {
    if (playing) player?.pause();
    else player?.play();
    bumpOsd();
  }

  function seekBy(delta: number) {
    if (!data) return;
    const base = pendingSeek ?? cur;
    pendingSeek = Math.max(0, Math.min(dur || Infinity, base + delta));
    bumpOsd();
    clearTimeout(seekTimer);
    // Зводимо серію натискань в один seek: AVPlay не любить частих seekTo.
    seekTimer = setTimeout(() => {
      if (pendingSeek !== null) player?.seek(pendingSeek);
      cur = pendingSeek ?? cur;
      pendingSeek = null;
      bumpOsd();
    }, 700);
  }

  /* ---------- Меню налаштувань ---------- */

  const ASPECTS: Array<[AspectMode, string]> = [
    ["fit", "Вписати"],
    ["fill", "Заповнити"],
    ["stretch", "Розтягнути"],
  ];

  type Row = { id: Exclude<Menu, "root" | null>; icon: IconName; label: string; value: string };
  const rows = $derived<Row[]>(
    [
      translators.length > 1 ? { id: "voice", icon: "languages", label: "Озвучка", value: translatorName } : null,
      data?.qualities.length ? { id: "quality", icon: "sparkles", label: "Якість", value: quality } : null,
      speeds.length > 1 ? { id: "speed", icon: "gauge", label: "Швидкість", value: speedLabel(speed) } : null,
      { id: "aspect", icon: "ratio", label: "Формат кадру", value: ASPECTS.find(([m]) => m === aspect)?.[1] ?? "" },
    ].filter((r): r is Row => r !== null),
  );

  type Option = { key: string; label: string; selected: boolean; pick: () => void };
  const options = $derived.by<Option[]>(() => {
    switch (menu) {
      case "voice":
        return translators.map((t) => ({ key: t.id, label: t.name, selected: t.id === translatorId, pick: () => changeTranslator(t.id) }));
      case "quality":
        return (data?.qualities ?? []).map((q) => ({ key: q.label, label: q.label, selected: q.label === quality, pick: () => changeQuality(q.label) }));
      case "speed":
        return speeds.map((r) => ({ key: String(r), label: speedLabel(r), selected: r === speed, pick: () => changeSpeed(r) }));
      case "aspect":
        return ASPECTS.map(([m, label]) => ({ key: m, label, selected: m === aspect, pick: () => changeAspect(m) }));
      default:
        return [];
    }
  });
  const menuTitle = $derived(rows.find((r) => r.id === menu)?.label ?? "Налаштування");

  function openMenu(m: Exclude<Menu, null>) {
    menu = m;
    osd = true;
    clearTimeout(hideTimer);
  }

  function backToRoot() {
    returnRow = menu;
    menu = "root";
  }

  function closeMenu() {
    menu = null;
    bumpOsd();
  }

  function changeTranslator(tid: string) {
    menu = null;
    if (tid === translatorId && !error) return bumpOsd();
    if (!isSeries) return void start(1, 1, cur, tid);
    const list = episodesOf(tid);
    const same = list.find(isCurrent);
    if (same) return void start(same.season, same.episode, cur, tid);
    // Найближча серія: спершу в тому ж сезоні, далі — найближчий сезон.
    const near = [...list].sort(
      (a, b) =>
        Math.abs(a.season - episode.season) - Math.abs(b.season - episode.season) ||
        Math.abs(a.episode - episode.episode) - Math.abs(b.episode - episode.episode),
    )[0];
    if (!near) return void start(episode.season, episode.episode, cur, tid);
    showToast(`У цій озвучці немає S${episode.season}E${episode.episode} — вмикаю S${near.season}E${near.episode}`);
    void start(near.season, near.episode, 0, tid);
  }

  function changeQuality(label: string) {
    closeMenu();
    if (!data || label === quality) return;
    quality = label;
    const url = pickUrl(data, label);
    if (url) void player?.load(url, cur);
  }

  function changeSpeed(r: number) {
    closeMenu();
    if (r === speed) return;
    if (player?.setSpeed(r)) speed = r;
    else showToast("Ця швидкість не підтримується для цього потоку");
  }

  function changeAspect(m: AspectMode) {
    closeMenu();
    aspect = m;
    player?.setAspect(m);
  }

  function close() {
    saveProgress();
    router.close();
  }

  const step = () => library.settings.seekStepSec;

  const inControls = () => Boolean(document.activeElement?.closest(".controls"));

  const offAction = onAction((a) => {
    switch (a) {
      case "back":
        if (menu === "root") closeMenu();
        else if (menu) backToRoot();
        else if (error) close();
        else if (upNext && !osd) upNextDismissed = true;
        else if (osd && pstate === "playing") hideOsd();
        else close();
        return true;
      case "playPause":
        toggle();
        return true;
      case "play":
        player?.play();
        bumpOsd();
        return true;
      case "pause":
        player?.pause();
        bumpOsd();
        return true;
      case "stop":
        close();
        return true;
      case "forward":
        seekBy(step() * 3);
        return true;
      case "rewind":
        seekBy(-step() * 3);
        return true;
      case "next":
        goEp(nextEp);
        return true;
      case "prev":
        goEp(prevEp);
        return true;
    }
    // Відкрите меню чи екран помилки — звичайна навігація по кнопках.
    if (menu || error) return false;
    if (!osd) {
      // Прихований OSD: «вліво/вправо» — перемотка з фокусом на повзунку,
      // OK — пауза (або наступна серія з картки), вгору/вниз — кнопки керування.
      if (a === "left" || a === "right") {
        focusEl(scrubEl());
        seekBy(a === "left" ? -step() : step());
      } else if (a === "ok" && upNext) goEp(nextEp);
      else if (a === "ok") toggle();
      else {
        focusEl(playBtn());
        bumpOsd();
      }
      return true;
    }
    if ((a === "left" || a === "right") && document.activeElement === scrubEl()) {
      seekBy(a === "left" ? -step() : step());
      return true;
    }
    bumpOsd();
    if (a === "down" && inControls()) {
      // З ряду кнопок — одразу на поточну серію, а не на геометрично найближчу картку.
      if (hasRail) focusEl(railEl?.querySelector<HTMLElement>("[aria-current='true']") ?? railEl?.querySelector<HTMLElement>("[data-nav]"));
      return true;
    }
    return false; // навігація по кнопках OSD і ряду серій
  });

  /** Фокус на обраному пункті підменю (або першому рядку кореневого меню). */
  function focusSelected(node: HTMLElement) {
    const row = returnRow;
    returnRow = null;
    const t = setTimeout(() =>
      focusEl(
        (row && node.querySelector<HTMLElement>(`[data-row='${row}']`)) ??
          node.querySelector<HTMLElement>("[role='menuitemradio'][aria-checked='true']") ??
          node.querySelector<HTMLElement>("[data-nav]"),
      ),
    );
    return { destroy: () => clearTimeout(t) };
  }

  onMount(() => {
    if (avplay) document.documentElement.classList.add("video-plane");
    keys = availableKeys(req.url);
    player = createPlayer(
      {
        state: (s) => {
          pstate = s;
          if (s === "ended") {
            saveProgress();
            // «Назад» на картці наступної серії скасовує автоперехід для цієї серії.
            if (library.settings.autoplayNext && nextEp && !upNextDismissed) goEp(nextEp);
            else osd = true;
          }
          if (s === "paused") osd = true;
        },
        time: (c, d) => {
          cur = c;
          if (d) dur = d;
        },
        error: (m) => (error = m),
      },
      video,
    );
    speeds = player.speeds;
    void start(req.season, req.episode, req.startSec);
    saveTimer = setInterval(saveProgress, 15_000);
  });

  onDestroy(() => {
    offAction();
    clearTimeout(hideTimer);
    clearTimeout(seekTimer);
    clearTimeout(toastTimer);
    clearInterval(saveTimer);
    player?.destroy();
    document.documentElement.classList.remove("video-plane");
  });
</script>

<div class={["player", { plane: avplay }]} {@attach navScope()}>
  {#if avplay}
    <object type="application/avplayer" class="surface" title="video"></object>
  {:else}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={video} class="surface" playsinline></video>
  {/if}

  {#if pstate === "loading" || pstate === "buffering"}
    <div class="center"><Spinner size={96} /></div>
  {/if}

  {#if error && !menu}
    <div class="error">
      <Icon name="circleAlert" size={72} stroke={1.5} />
      <h2>Не вдалося відтворити</h2>
      <p>{error}</p>
      <div class="row">
        <Button icon="rotateCw" autofocus onclick={() => start(episode.season, episode.episode, cur)}>Ще раз</Button>
        {#if translators.length > 1}
          <Button icon="languages" onclick={() => openMenu("voice")}>Інша озвучка</Button>
        {/if}
        <Button icon="x" onclick={close}>Закрити</Button>
      </div>
    </div>
  {:else if !error}
    <div class={["osd", { hidden: !osd || menu, "rail-open": railFocus }]}>
      <div class="scrim-top"></div>
      <div class="scrim-bottom"></div>

      <header class="top">
        <h1>{req.title}</h1>
        <p class="sub">
          {#if isSeries}<span>{multiSeason ? `Сезон ${episode.season} · ` : ""}{epTitle(episode)}</span>{/if}
          {#if translatorName && translators.length > 1}<span class="dot">·</span><span>{translatorName}</span>{/if}
        </p>
      </header>

      <div class={["bottom", { "with-rail": hasRail }]}>
        <div class="timeline">
          <div class="times">
            <span>{fmt(shownTime)}</span>
            <span class="dim">{dur ? fmt(dur) : "--:--"}</span>
          </div>
          <!-- Повзунок: у фокусі «вліво/вправо» перемотують, а не переходять між кнопками. -->
          <div class="scrub" role="slider" aria-label="Перемотка" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(shownTime)} tabindex="-1" {@attach focusable()}>
            <div class={["track", { seeking: pendingSeek !== null }]}>
              <div class="fill" style:width="{dur ? (shownTime / dur) * 100 : 0}%"></div>
              <div class="knob" style:left="{dur ? (shownTime / dur) * 100 : 0}%"></div>
            </div>
          </div>
        </div>

        <div class="controls" data-nav-group>
          <div class="side left">
            {#if translators.length > 1}
              <button class="pill glass" {@attach focusable()} onclick={() => openMenu("voice")}>
                <Icon name="languages" size={28} /><span>{translatorName}</span>
              </button>
            {/if}
          </div>

          <div class="transport">
            {#if isSeries}
              <button class="ctl glass small" aria-label="Попередня серія" disabled={!prevEp} {@attach focusable()} onclick={() => goEp(prevEp)}>
                <Icon name="skipBack" size={26} fill />
              </button>
            {/if}
            <button class="ctl glass" aria-label="Назад на {step()} с" {@attach focusable()} onclick={() => seekBy(-step())}>
              <Icon name="rotateCcw" size={30} />
            </button>
            <button class="ctl glass play" aria-label="Пауза / відтворення" {@attach focusable(() => ({ autofocus: true }))} onclick={toggle}>
              <Icon name={playing ? "pause" : "play"} size={40} fill />
            </button>
            <button class="ctl glass" aria-label="Вперед на {step()} с" {@attach focusable()} onclick={() => seekBy(step())}>
              <Icon name="rotateCw" size={30} />
            </button>
            {#if isSeries}
              <button class="ctl glass small" aria-label="Наступна серія" disabled={!nextEp} {@attach focusable()} onclick={() => goEp(nextEp)}>
                <Icon name="skipForward" size={26} fill />
              </button>
            {/if}
          </div>

          <div class="side right">
            <button class="ctl glass" aria-label="Налаштування" {@attach focusable()} onclick={() => openMenu("root")}>
              <Icon name="settings" size={30} />
            </button>
          </div>
        </div>

        {#if hasRail}
          <div
            class="rail"
            data-nav-group
            bind:this={railEl}
            onfocusin={() => (railFocus = true)}
            onfocusout={() => (railFocus = false)}
          >
            {#each epList as e (e.season + ":" + e.episode)}
              {const current = $derived(isCurrent(e))}
              <button class="ep" aria-current={current} {@attach focusable()} onclick={() => pickEpisode(e)}>
                <div class="thumb">
                  {#if initial.thumb}<img src={initial.thumb} alt="" loading="lazy" />{/if}
                  <span class="num">{e.episode}</span>
                  {#if current}
                    <span class="badge">Зараз</span>
                    {#if dur}<div class="ep-progress"><div style:width="{(shownTime / dur) * 100}%"></div></div>{/if}
                  {/if}
                </div>
                <p class="ep-title">{epTitle(e)}</p>
                {#if multiSeason}<p class="ep-sub">Сезон {e.season}</p>{/if}
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </div>

    {#if upNext && nextEp}
      <button class={["upnext glass", { raised: osd }]} {@attach focusable()} onclick={() => goEp(nextEp)}>
        <div class="thumb">
          {#if initial.thumb}<img src={initial.thumb} alt="" />{/if}
          <span class="num">{nextEp.episode}</span>
          {#if library.settings.autoplayNext}<div class="countdown" style:width="{(remaining / UP_NEXT_SEC) * 100}%"></div>{/if}
        </div>
        <div class="upnext-text">
          <p class="eyebrow">
            {library.settings.autoplayNext ? `Наступна серія через ${remaining} с` : "Наступна серія"}
          </p>
          <p class="upnext-title">{epTitle(nextEp)}</p>
          {#if !osd}
            <p class="hint">OK — дивитися · Назад — {library.settings.autoplayNext ? "скасувати автоперехід" : "сховати"}</p>
          {/if}
        </div>
      </button>
    {/if}
  {/if}

  {#if menu}
    <div class="menu-scrim"></div>
    <aside class="menu glass" {@attach navScope()}>
      {#key menu}
        <div class="menu-body" {@attach fromAction(focusSelected)}>
          {#if menu === "root"}
            <h2 class="menu-title">Налаштування</h2>
            {#each rows as r (r.id)}
              <button class="mrow" data-row={r.id} {@attach focusable()} onclick={() => (menu = r.id)}>
                <Icon name={r.icon} size={30} />
                <span class="mtext"><span class="mlabel">{r.label}</span><span class="mvalue">{r.value}</span></span>
                <Icon name="chevronRight" size={28} />
              </button>
            {/each}
            {#if isSeries}
              <button
                class="mrow"
                role="switch"
                aria-checked={library.settings.autoplayNext}
                {@attach focusable()}
                onclick={() => library.updateSettings({ autoplayNext: !library.settings.autoplayNext })}
              >
                <Icon name="skipForward" size={30} />
                <span class="mtext"><span class="mlabel">Наступна серія автоматично</span></span>
                <span class={["switch", { on: library.settings.autoplayNext }]}></span>
              </button>
            {/if}
          {:else}
            <button class="mback" {@attach focusable()} onclick={backToRoot}>
              <Icon name="chevronLeft" size={30} /><span>{menuTitle}</span>
            </button>
            {#each options as o (o.key)}
              <button class="mrow option" role="menuitemradio" aria-checked={o.selected} {@attach focusable()} onclick={o.pick}>
                <span class="check">{#if o.selected}<Icon name="check" size={28} stroke={2.5} />{/if}</span>
                <span class="mtext"><span class="mlabel">{o.label}</span></span>
              </button>
            {/each}
            {#if menu === "speed" && avplay}<p class="note">Плеєр телевізора не підтримує дробових швидкостей.</p>{/if}
          {/if}
        </div>
      {/key}
    </aside>
  {/if}

  {#if toast}
    <div class="toast glass"><Icon name="languages" size={26} />{toast}</div>
  {/if}
</div>

<style>
  .player {
    position: absolute;
    inset: 0;
    z-index: 30;
    background: #000;
    overflow: hidden;
    /* Над відео скло щільніше, ніж на тлі застосунку. */
    --glass-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.07) 100%);
    --glass-line: rgba(255, 255, 255, 0.18);
    --glass-solid: rgba(28, 30, 38, 0.72);
  }
  .player.plane {
    background: transparent;
  }
  .surface {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: transparent;
  }
  .center {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /*
   * «Скло»: напівпрозора заливка з тонким світлим краєм і бліком зверху.
   * На ТВ відео йде окремою площиною під сторінкою, тож backdrop-filter там нічого не розмиє
   * і лише навантажить GPU — розмиття вмикаємо тільки в браузері.
   */
  .glass {
    background: var(--glass-solid);
    background-image: var(--glass-bg);
    border: 1px solid var(--glass-line);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.22),
      0 10px 30px rgba(0, 0, 0, 0.35);
  }
  .player:not(.plane) .glass {
    -webkit-backdrop-filter: blur(24px) saturate(1.6);
    backdrop-filter: blur(24px) saturate(1.6);
  }

  /* ---------- OSD ---------- */
  .osd {
    position: absolute;
    inset: 0;
    transition: opacity var(--dur-slow) var(--ease);
  }
  .osd.hidden {
    opacity: 0;
  }
  .scrim-top,
  .scrim-bottom {
    position: absolute;
    left: 0;
    right: 0;
    pointer-events: none;
  }
  .scrim-top {
    top: 0;
    height: 300px;
    background: linear-gradient(180deg, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0) 100%);
  }
  .scrim-bottom {
    bottom: 0;
    height: 560px;
    background: linear-gradient(0deg, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.5) 50%, rgba(0, 0, 0, 0) 100%);
    transition: height var(--dur-slow) var(--ease);
  }
  .rail-open .scrim-bottom {
    height: 760px;
  }
  .top {
    position: absolute;
    top: var(--safe-y);
    left: var(--safe-x);
    right: var(--safe-x);
  }
  .top h1 {
    font-size: var(--t-xl);
    font-weight: var(--w-bold);
    line-height: var(--lh-tight);
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
  }
  .sub {
    display: flex;
    align-items: center;
    gap: var(--s-3);
    margin-top: var(--s-2);
    color: rgba(255, 255, 255, 0.75);
    font-size: var(--t-m);
  }
  .dot {
    opacity: 0.6;
  }

  .bottom {
    position: absolute;
    left: 0;
    right: 0;
    bottom: var(--safe-y);
    display: flex;
    flex-direction: column;
    gap: var(--s-5);
    padding: 0 var(--safe-x);
    transition: transform var(--dur-slow) var(--ease);
  }
  /* Ряд серій виглядає з-під кнопок; фокус у ньому піднімає весь блок. */
  .bottom.with-rail {
    bottom: 0;
    transform: translateY(232px);
  }
  .rail-open .bottom.with-rail {
    transform: translateY(0);
  }

  .times {
    display: flex;
    justify-content: space-between;
    margin-bottom: var(--s-3);
    font-size: var(--t-s);
    font-variant-numeric: tabular-nums;
  }
  .dim {
    color: rgba(255, 255, 255, 0.7);
  }
  .scrub {
    display: block;
    padding: var(--s-3) 0;
    border-radius: var(--r-s);
    outline: none;
  }
  .track {
    position: relative;
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.25);
    transition: height var(--dur-fast) linear;
  }
  .track.seeking {
    height: 10px;
  }
  .fill {
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
  }
  .scrub:focus .track {
    height: 10px;
  }
  .scrub:focus .knob {
    background: var(--accent);
    transform: scale(1.35);
    box-shadow: 0 0 0 6px rgba(255, 255, 255, 0.25), 0 2px 8px rgba(0, 0, 0, 0.4);
  }
  .knob {
    transition: transform var(--dur-fast) var(--ease);
    position: absolute;
    top: 50%;
    width: 22px;
    height: 22px;
    margin: -11px 0 0 -11px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  }

  .controls {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
  }
  .side {
    display: flex;
    gap: var(--s-3);
  }
  .side.right {
    justify-content: flex-end;
  }
  .transport {
    display: flex;
    align-items: center;
    gap: var(--s-5);
  }
  .ctl,
  .pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    transition:
      transform var(--dur) var(--ease),
      background-color var(--dur-fast) linear,
      color var(--dur-fast) linear;
  }
  .ctl {
    width: 76px;
    height: 76px;
    border-radius: 50%;
  }
  .ctl.play {
    width: 104px;
    height: 104px;
  }
  .ctl.small {
    width: 64px;
    height: 64px;
  }
  .pill {
    gap: var(--s-3);
    height: 64px;
    max-width: 520px;
    padding: 0 var(--s-5);
    border-radius: var(--r-pill);
    font-size: var(--t-s);
    font-weight: var(--w-medium);
  }
  .pill span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .ctl:disabled {
    opacity: 0.35;
  }
  /* Один стан фокусу для всіх кнопок: акцентний колір, як в інших екранах. */
  .ctl:focus,
  .pill:focus {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
    transform: scale(1.1);
  }

  /* ---------- Ряд серій ---------- */
  .rail {
    display: flex;
    gap: var(--s-5);
    margin: 0 calc(-1 * var(--safe-x));
    padding: var(--s-4) var(--safe-x) var(--s-6);
    overflow-x: auto;
    scroll-padding: 0 var(--safe-x);
  }
  .ep {
    flex: none;
    width: 368px;
    text-align: left;
    opacity: 0.75;
    transition:
      opacity var(--dur-fast) linear,
      transform var(--dur) var(--ease);
  }
  .ep:focus,
  .ep[aria-current="true"] {
    opacity: 1;
  }
  .ep:focus {
    transform: scale(1.05);
  }
  .thumb {
    position: relative;
    aspect-ratio: 16 / 9;
    border-radius: var(--r-m);
    overflow: hidden;
    background: var(--surface-2);
    box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.1);
  }
  .ep:focus .thumb {
    box-shadow: 0 0 0 var(--focus-width) var(--accent);
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 25%;
    filter: brightness(0.62);
  }
  .num {
    position: absolute;
    left: var(--s-4);
    bottom: var(--s-2);
    font-size: 64px;
    font-weight: var(--w-bold);
    line-height: 1;
    color: #fff;
    text-shadow: 0 2px 16px rgba(0, 0, 0, 0.6);
  }
  .badge {
    position: absolute;
    top: var(--s-3);
    left: var(--s-3);
    padding: 2px var(--s-3);
    border-radius: var(--r-s);
    background: var(--accent);
    color: var(--on-accent);
    font-size: var(--t-xs);
    font-weight: var(--w-bold);
  }
  .ep-progress {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 6px;
    background: rgba(255, 255, 255, 0.25);
  }
  .ep-progress div {
    height: 100%;
    background: var(--accent);
  }
  .ep-title {
    margin-top: var(--s-3);
    font-size: var(--t-s);
    font-weight: var(--w-medium);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .ep-sub {
    color: rgba(255, 255, 255, 0.65);
    font-size: var(--t-xs);
  }

  /* ---------- Наступна серія ---------- */
  .upnext {
    position: absolute;
    right: var(--safe-x);
    bottom: var(--safe-y);
    display: flex;
    align-items: center;
    gap: var(--s-4);
    width: 640px;
    padding: var(--s-3);
    border-radius: var(--r-l);
    text-align: left;
    transition:
      bottom var(--dur-slow) var(--ease),
      transform var(--dur) var(--ease);
  }
  .upnext.raised {
    bottom: 330px;
  }
  .upnext:focus {
    box-shadow: 0 0 0 var(--focus-width) #fff;
    transform: scale(1.04);
  }
  .upnext .thumb {
    flex: none;
    width: 256px;
  }
  .upnext .num {
    font-size: 48px;
  }
  .countdown {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 6px;
    background: var(--accent);
    transition: width 1s linear;
  }
  .upnext-text {
    min-width: 0;
  }
  .eyebrow {
    color: rgba(255, 255, 255, 0.7);
    font-size: var(--t-xs);
    font-variant-numeric: tabular-nums;
  }
  .upnext-title {
    font-size: var(--t-m);
    font-weight: var(--w-bold);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .hint {
    margin-top: var(--s-1);
    color: rgba(255, 255, 255, 0.55);
    font-size: var(--t-xs);
  }

  /* ---------- Помилка ---------- */
  .error {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s-4);
    background: var(--scrim);
    color: var(--text-dim);
    text-align: center;
  }
  .error h2 {
    color: var(--text);
    font-size: var(--t-xl);
  }
  .error p {
    max-width: 1000px;
    margin-bottom: var(--s-4);
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--s-4);
  }

  /* ---------- Меню ---------- */
  .menu-scrim {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgba(0, 0, 0, 0) 40%, rgba(0, 0, 0, 0.55) 100%);
  }
  .menu {
    position: absolute;
    top: var(--safe-y);
    right: var(--safe-x);
    max-height: calc(100% - 2 * var(--safe-y));
    width: 640px;
    display: flex;
    flex-direction: column;
    padding: var(--s-5) var(--s-4);
    border-radius: 28px;
  }
  .menu-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
    overflow-y: auto;
    padding: var(--s-2);
    scroll-padding: var(--s-5) 0;
  }
  .menu-title {
    padding: var(--s-2) var(--s-4) var(--s-4);
    font-size: var(--t-l);
    font-weight: var(--w-bold);
  }
  .mrow,
  .mback {
    display: flex;
    align-items: center;
    gap: var(--s-4);
    min-height: 88px;
    padding: var(--s-3) var(--s-5);
    border-radius: var(--r-l);
    text-align: left;
    color: #fff;
    transition:
      background-color var(--dur-fast) linear,
      color var(--dur-fast) linear;
  }
  .mback {
    min-height: 72px;
    font-size: var(--t-l);
    font-weight: var(--w-bold);
  }
  .mrow.option {
    min-height: 72px;
  }
  .mrow:focus,
  .mback:focus {
    background: #fff;
    color: #0b0d12;
  }
  .mtext {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .mlabel {
    font-size: var(--t-m);
    font-weight: var(--w-medium);
  }
  .mvalue {
    font-size: var(--t-xs);
    opacity: 0.7;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .check {
    width: 28px;
    flex: none;
  }
  .switch {
    position: relative;
    flex: none;
    width: 64px;
    height: 36px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.25);
    transition: background-color var(--dur-fast) linear;
  }
  .switch::after {
    content: "";
    position: absolute;
    top: 4px;
    left: 4px;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #fff;
    transition: transform var(--dur) var(--ease);
  }
  .switch.on {
    background: var(--accent);
  }
  .switch.on::after {
    transform: translateX(28px);
  }
  .mrow:focus .switch:not(.on) {
    background: rgba(0, 0, 0, 0.25);
  }
  .note {
    padding: var(--s-3) var(--s-5);
    color: rgba(255, 255, 255, 0.55);
    font-size: var(--t-xs);
  }

  .toast {
    position: absolute;
    top: var(--safe-y);
    right: var(--safe-x);
    display: flex;
    align-items: center;
    gap: var(--s-3);
    max-width: 900px;
    padding: var(--s-3) var(--s-5);
    border-radius: var(--r-pill);
    color: var(--text);
    font-size: var(--t-s);
  }
</style>
