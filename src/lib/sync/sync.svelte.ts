/**
 * Синхронізація KFDX: «Продовжити перегляд» і «Дивитися пізніше» спільні з іншими пристроями,
 * зокрема із застосунками UDX (той самий протокол, простір `udx`).
 *
 * Сервер (packages/sync-worker у KFDX) бачить лише зашифрований зліпок. Ключ — код синхронізації,
 * він сервера не торкається. Адресу дає `VITE_KFDX_SYNC_URL` під час збірки або поле в налаштуваннях.
 */
import { load, save } from "../store/persist";
import { library } from "../store/library.svelte";
import {
  decryptPairingCode,
  decryptSyncBlob,
  deriveRoomId,
  encryptSyncBlob,
  generatePairSecret,
  generateSyncCode,
  isValidSyncCode,
  normalizeSyncCode,
} from "./crypto";
import { mergeSnapshots, snapshotsEqual, type SyncSnapshot } from "./merge";
import { buildPairQrUri } from "./qr";
import { createEmptySnapshot, fromSnapshot, noteChange, toSnapshot } from "./snapshot";

const NS = "udx";
const PUSH_DELAY_MS = 4000;

export interface SyncConfig {
  code: string;
  serverUrl: string;
  /** Коли востаннє вдалося, мс; 0 — ще ні разу. */
  syncedAt: number;
}

export type PollResult = { status: "pending" | "expired" } | { status: "ready"; code: string };

export interface Pairing {
  pin: string;
  qrUri: string;
  poll(): Promise<PollResult>;
}

const cleanUrl = (u: string) => u.trim().replace(/\/+$/, "");
export const isServerUrl = (u: string) => /^https?:\/\/[^\s/]+/i.test(u.trim());
const DEFAULT_SERVER = cleanUrl(import.meta.env?.VITE_KFDX_SYNC_URL ?? "");

async function request(url: string, method = "GET", body?: unknown): Promise<{ status: number; ok: boolean; data: any }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12_000);
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    });
    return { status: res.status, ok: res.ok, data: await res.json().catch(() => null) };
  } catch {
    throw new Error("Сервер синхронізації не відповідає");
  } finally {
    clearTimeout(timer);
  }
}

class Sync {
  config = $state<SyncConfig>({ code: "", serverUrl: DEFAULT_SERVER, syncedAt: 0, ...load<Partial<SyncConfig>>("sync", {}) });
  busy = $state(false);
  error = $state("");

  #inFlight: Promise<boolean> | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;

  get enabled(): boolean {
    return isValidSyncCode(this.config.code);
  }

  /** Підключає синхронізацію до бібліотеки й одразу забирає новини з інших пристроїв. */
  init(): void {
    library.onchange = (c) => {
      if (!this.enabled) return;
      this.#saveMirror(noteChange(this.#mirror(), c.kind, c.urls, c.removed));
      this.#schedule();
    };
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && this.enabled) void this.now();
    });
    if (this.enabled) void this.now();
  }

  setServer(url: string): void {
    this.#patch({ serverUrl: cleanUrl(url) });
  }

  /** Новий код: цей телевізор починає спільний список. */
  create(): Promise<boolean> {
    return this.join(generateSyncCode());
  }

  /** Приєднатися до списку з наявним кодом. */
  join(code: string): Promise<boolean> {
    if (!isValidSyncCode(code)) throw new Error("Код має 16 символів: літери й цифри");
    this.#saveMirror(createEmptySnapshot());
    this.#patch({ code: normalizeSyncCode(code), syncedAt: 0 });
    return this.now();
  }

  /** Записи на цьому телевізорі лишаються, на сервері й інших пристроях — теж. */
  disable(): void {
    clearTimeout(this.#timer);
    this.#saveMirror(createEmptySnapshot());
    this.#patch({ code: "", syncedAt: 0 });
    this.error = "";
  }

  /** Синхронізувати зараз; `false` — не вдалося, причина в `error`. */
  now(): Promise<boolean> {
    this.#inFlight ??= this.#run().finally(() => {
      this.#inFlight = null;
      this.busy = false;
    });
    return this.#inFlight;
  }

  async #run(): Promise<boolean> {
    const { code, serverUrl } = this.config;
    this.busy = true;
    this.error = "";
    try {
      if (!isServerUrl(serverUrl)) throw new Error("Не вказано адресу сервера синхронізації");
      const url = `${serverUrl}/sync/${deriveRoomId(code, NS)}`;
      const got = await request(url);
      if (!got.ok && got.status !== 404) throw new Error(`Сервер відповів помилкою ${got.status}`);
      const remote: SyncSnapshot | null = got.ok ? JSON.parse(decryptSyncBlob(got.data.blob, code, NS)) : null;

      // Поки чекали на мережу, код могли змінити чи вимкнути синхронізацію.
      if (this.config.code !== code) return false;
      // Від читання бібліотеки до запису — без await: зміна, зроблена за цей час, не загубиться.
      const local = toSnapshot(this.#mirror(), library.progress, library.watchLater);
      const merged = mergeSnapshots(local, remote ?? createEmptySnapshot());
      this.#saveMirror(merged);
      const next = fromSnapshot(merged, library.progress, library.watchLater);
      if (remote && !snapshotsEqual(local, merged)) library.applySync(next.progress, next.watchLater);

      if (!remote || !snapshotsEqual(remote, merged)) {
        const put = await request(url, "PUT", { blob: encryptSyncBlob(JSON.stringify(merged), code, NS) });
        if (!put.ok) throw new Error(`Сервер не зберіг дані: помилка ${put.status}`);
      }
      if (this.config.code === code) this.#patch({ syncedAt: Date.now() });
      return true;
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      return false;
    }
  }

  /** QR і PIN для телефона, на якому синхронізацію вже ввімкнено: він передасть сюди свій код. */
  async startPairing(): Promise<Pairing> {
    const base = this.config.serverUrl;
    if (!isServerUrl(base)) throw new Error("Не вказано адресу сервера синхронізації");
    const res = await request(`${base}/pair`, "POST");
    if (!res.ok || !res.data?.pairId) throw new Error(`Сервер відповів помилкою ${res.status}`);
    const pin = String(res.data.pairId).toUpperCase();
    const secret = generatePairSecret();
    return {
      pin,
      qrUri: buildPairQrUri(pin, secret, base),
      async poll() {
        const r = await request(`${base}/pair/${pin}`);
        if (r.status === 404) return { status: "expired" };
        if (r.status !== 200 || typeof r.data?.payload !== "string") return { status: "pending" };
        // Сканували QR — зашифровано секретом із нього; вводили PIN — самим PIN.
        let code: string;
        try {
          code = decryptPairingCode(r.data.payload, secret);
        } catch {
          code = decryptPairingCode(r.data.payload, pin);
        }
        return { status: "ready", code };
      },
    };
  }

  #schedule(): void {
    clearTimeout(this.#timer);
    // Якщо саме йде синхронізація, вона могла вже прочитати бібліотеку: дочекатися й пройти ще раз.
    this.#timer = setTimeout(async () => {
      await this.#inFlight;
      if (this.enabled) await this.now();
    }, PUSH_DELAY_MS);
  }

  #patch(p: Partial<SyncConfig>): void {
    this.config = { ...this.config, ...p };
    save("sync", this.config);
  }

  #mirror(): SyncSnapshot {
    return { ...createEmptySnapshot(), ...load<Partial<SyncSnapshot>>("sync_mirror", {}) };
  }

  #saveMirror(s: SyncSnapshot): void {
    save("sync_mirror", s);
  }
}

export const sync = new Sync();
