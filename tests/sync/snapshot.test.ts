import { describe, expect, test } from "bun:test";
import { decryptSyncBlob, encryptSyncBlob, generateSyncCode, sha256Hex } from "../../src/lib/sync/crypto";
import { mergeSnapshots, snapshotsEqual, type SyncSnapshot } from "../../src/lib/sync/merge";
import { createEmptySnapshot, fromSnapshot, noteChange, sharedId, toSnapshot } from "../../src/lib/sync/snapshot";
import type { Bookmark, Progress } from "../../src/lib/store/library.svelte";

const NOW = Date.now();
const T = Math.floor(NOW / 1000);
const EN = "https://eneyida.tv/1234-dune.html";
const UAS = "https://uaserials.com/853-dyvni-dyva-s2016.html";
const UAK = "https://uakino.best/filmy/99-shchos.html";

const prog = (url: string, o: Partial<Progress> = {}): Progress => ({
  url, title: "Т", poster: "p", source: "eneyida", entityType: "Фільм", season: 1, episode: 1,
  positionSec: 100, durationSec: 1000, updatedAt: NOW, ...o,
});
const later = (url: string, o: Partial<Bookmark> = {}): Bookmark => ({
  url, title: "Т", poster: "p", source: "eneyida", entityType: "Фільм", addedAt: NOW, ...o,
});
const empty = createEmptySnapshot;

describe("синхронізація: зліпок", () => {
  test("ідентифікатори ті самі, що в KFDX", () => {
    expect(sharedId(EN)?.id).toBe("en-1234");
    expect(sharedId(UAS)?.id).toBe("uas_853");
    expect(sharedId("https://uafix.net/serials/silo/")?.id).toBe("uf-silo");
    expect(sharedId("https://anitube.in.ua/4110-naruto.html")?.id).toBe("at-4110");
    expect(sharedId(UAK)).toBeNull();
    expect(sharedId("сміття")).toBeNull();
  });

  test("SHA-256 і шифрування", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    const code = generateSyncCode();
    const blob = encryptSyncBlob("Дюна 🎬", code, "udx");
    expect(decryptSyncBlob(blob, code, "udx")).toBe("Дюна 🎬");
    expect(() => decryptSyncBlob(blob, generateSyncCode(), "udx")).toThrow();
  });

  test("фільм іде без сезону, серіал — із серією в episodes; чужі сайти й озвучки не йдуть", () => {
    const s = toSnapshot(empty(), [
      prog(EN, { translatorId: "uakino:1" }),
      prog(UAS, { season: 2, episode: 3, isSeries: true, translatorId: "uas:1" }),
      prog(UAK),
    ], [later(EN), later(UAK)]);
    expect(s.progress).toHaveLength(2);
    expect(s.progress[0]).toMatchObject({ media_id: "en-1234", season: null, translator_id: null, media_type: "movie", updated_at: T });
    expect(s.progress[1]).toMatchObject({ media_id: "uas_853", season: 2, episode: 3, translator_id: "uas:1" });
    expect(s.episodes.uas_853).toHaveLength(1);
    expect(s.bookmarks.map((b) => [b.media_id, b.category])).toEqual([["en-1234", "planned"]]);
  });

  test("свіжіший запис з телефона перемагає, а записи поза зліпком лишаються", () => {
    const mine = [prog(EN, { updatedAt: NOW - 60_000 }), prog(UAK)];
    const phone = toSnapshot(empty(), [prog(EN, { positionSec: 700 })], []);
    const merged = mergeSnapshots(toSnapshot(empty(), mine, []), phone);
    const out = fromSnapshot(merged, mine, []);
    expect(out.progress.find((p) => p.url === EN)?.positionSec).toBe(700);
    expect(out.progress.some((p) => p.url === UAK)).toBe(true);
  });

  test("видалене тут не воскресає, а додане знову — лишається", () => {
    const remote = toSnapshot(empty(), [], [later(EN, { addedAt: NOW - 60_000 })]);
    const deleted = noteChange(remote, "watchLater", [EN], true, NOW - 30_000);
    let m = mergeSnapshots(toSnapshot(deleted, [], []), remote);
    expect(fromSnapshot(m, [], []).watchLater).toEqual([]);
    const again = [later(EN)];
    m = mergeSnapshots(toSnapshot(noteChange(m, "watchLater", [EN], false), [], again), m);
    expect(fromSnapshot(m, [], again).watchLater).toHaveLength(1);
  });

  test("видалене на телефоні зникає й тут", () => {
    const mine = [later(EN, { addedAt: NOW - 60_000 })];
    const phone = noteChange(empty(), "watchLater", [EN], true, NOW);
    expect(fromSnapshot(mergeSnapshots(toSnapshot(empty(), [], mine), phone), [], mine).watchLater).toEqual([]);
  });

  test("категорії й прогрес серій, яких ми не показуємо, не губляться", () => {
    const base = toSnapshot(empty(), [prog(UAS, { season: 1, episode: 1, isSeries: true, updatedAt: NOW - 90_000 })], [later(EN)]);
    const phone: SyncSnapshot = { ...base, bookmarks: [{ ...base.bookmarks[0], category: "completed" }] };
    const merged = mergeSnapshots(empty(), phone);
    const lib = fromSnapshot(merged, [], []);
    expect(lib.watchLater).toEqual([]);
    const next = toSnapshot(merged, [prog(UAS, { season: 1, episode: 2, isSeries: true })], lib.watchLater);
    expect(next.bookmarks[0].category).toBe("completed");
    expect(next.episodes.uas_853.map((e) => e.episode)).toEqual([1, 2]);
  });

  test("повторна синхронізація без змін нічого не змінює", () => {
    const p = [prog(EN), prog(UAS, { season: 2, isSeries: true })];
    const merged = mergeSnapshots(toSnapshot(empty(), p, [later(EN)]), empty());
    const lib = fromSnapshot(merged, p, [later(EN)]);
    expect(snapshotsEqual(toSnapshot(merged, lib.progress, lib.watchLater), merged)).toBe(true);
  });
});
