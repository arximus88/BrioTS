/// <reference types="svelte" />
/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** Ключ TMDB API v3 (необов'язковий): підказки назв для пошуку з опечатками. */
  readonly VITE_TMDB_API_KEY?: string;
  /** Адреса сервера KFDX Sync (необов'язкова): без неї її вводять у налаштуваннях. */
  readonly VITE_KFDX_SYNC_URL?: string;
}
