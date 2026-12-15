/**
 * Інлайн-іконки: лише ті, що використовує застосунок.
 * Іконки меню (search, house, film, tv, smile, sparkles, bookmark, settings) — власні, для BrioTS.
 * Решта — Lucide v1.88.0 (https://lucide.dev), ліцензія ISC:
 * Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
 * All other copyright (c) for Lucide are held by Lucide Contributors 2022.
 * Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee
 * is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
 */

export const ICONS = {
  play: "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>",
  pause: "<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/> <rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/>",
  search: "<circle cx=\"10.75\" cy=\"10.75\" r=\"6.75\"/><path d=\"m15.75 15.75 4.5 4.5\"/>",
  settings: "<path d=\"M10.3 3.4a1.75 1.75 0 0 1 3.4 0l.2.9a1.75 1.75 0 0 0 2.4 1.2l.85-.4a1.75 1.75 0 0 1 2.4 2.4l-.4.85a1.75 1.75 0 0 0 1.2 2.4l.9.2a1.75 1.75 0 0 1 0 3.4l-.9.2a1.75 1.75 0 0 0-1.2 2.4l.4.85a1.75 1.75 0 0 1-2.4 2.4l-.85-.4a1.75 1.75 0 0 0-2.4 1.2l-.2.9a1.75 1.75 0 0 1-3.4 0l-.2-.9a1.75 1.75 0 0 0-2.4-1.2l-.85.4a1.75 1.75 0 0 1-2.4-2.4l.4-.85a1.75 1.75 0 0 0-1.2-2.4l-.9-.2a1.75 1.75 0 0 1 0-3.4l.9-.2a1.75 1.75 0 0 0 1.2-2.4l-.4-.85a1.75 1.75 0 0 1 2.4-2.4l.85.4a1.75 1.75 0 0 0 2.4-1.2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  bookmark: "<path d=\"M6.25 5.5A2.25 2.25 0 0 1 8.5 3.25h7a2.25 2.25 0 0 1 2.25 2.25v14a.9.9 0 0 1-1.4.75L12 17.3l-4.35 2.95a.9.9 0 0 1-1.4-.75z\"/>",
  star: "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\"/>",
  house: "<path d=\"M3.75 10.4 12 3.9l8.25 6.5v8.6a1.75 1.75 0 0 1-1.75 1.75H15v-5.5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5.5H5.5A1.75 1.75 0 0 1 3.75 19z\"/>",
  film: "<rect x=\"3.5\" y=\"4\" width=\"17\" height=\"16\" rx=\"3.5\"/><path d=\"M8 4v16M16 4v16M3.5 12h4.5M16 12h4.5\"/>",
  tv: "<rect x=\"2.75\" y=\"6.75\" width=\"18.5\" height=\"13\" rx=\"3.25\"/><path d=\"m8.5 3 3.5 3.5L15.5 3\"/><path d=\"M10.6 10.6v4.8l3.9-2.4z\"/>",
  sparkles: "<path d=\"M10 6.5c.75 3.9 2.6 5.75 6.5 6.5-3.9.75-5.75 2.6-6.5 6.5-.75-3.9-2.6-5.75-6.5-6.5 3.9-.75 5.75-2.6 6.5-6.5z\"/><path d=\"M18 2.75c.3 1.55 1.05 2.3 2.6 2.6-1.55.3-2.3 1.05-2.6 2.6-.3-1.55-1.05-2.3-2.6-2.6 1.55-.3 2.3-1.05 2.6-2.6z\"/>",
  smile: "<circle cx=\"12\" cy=\"12\" r=\"8.75\"/><path d=\"M9 10.25h.01M15 10.25h.01\" stroke-width=\"2.8\"/><path d=\"M8.6 14.3a4.2 4.2 0 0 0 6.8 0\"/>",
  rotateCcw: "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/> <path d=\"M3 3v5h5\"/>",
  rotateCw: "<path d=\"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\"/> <path d=\"M21 3v5h-5\"/>",
  skipForward: "<path d=\"M21 4v16\"/> <path d=\"M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z\"/>",
  skipBack: "<path d=\"M17.971 4.285A2 2 0 0 1 21 6v12a2 2 0 0 1-3.029 1.715l-9.997-5.998a2 2 0 0 1-.003-3.432z\"/> <path d=\"M3 20V4\"/>",
  chevronLeft: "<path d=\"m15 18-6-6 6-6\"/>",
  chevronRight: "<path d=\"m9 18 6-6-6-6\"/>",
  chevronDown: "<path d=\"m6 9 6 6 6-6\"/>",
  arrowRight: "<path d=\"M5 12h14\"/> <path d=\"m12 5 7 7-7 7\"/>",
  x: "<path d=\"M18 6 6 18\"/> <path d=\"m6 6 12 12\"/>",
  loaderCircle: "<path d=\"M21 12a9 9 0 1 1-6.219-8.56\"/>",
  circleAlert: "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/> <line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>",
  history: "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/> <path d=\"M3 3v5h5\"/> <path d=\"M12 7v5l4 2\"/>",
  trash2: "<path d=\"M10 11v6\"/> <path d=\"M14 11v6\"/> <path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/> <path d=\"M3 6h18\"/> <path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>",
  info: "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M12 16v-4\"/> <path d=\"M12 8h.01\"/>",
  gauge: "<path d=\"m12 14 4-4\"/> <path d=\"M3.34 19a10 10 0 1 1 17.32 0\"/>",
  ratio: "<rect width=\"12\" height=\"20\" x=\"6\" y=\"2\" rx=\"2\"/> <rect width=\"20\" height=\"12\" x=\"2\" y=\"6\" rx=\"2\"/>",
  check: "<path d=\"M20 6 9 17l-5-5\"/>",
  listVideo: "<path d=\"M21 5H3\"/> <path d=\"M10 12H3\"/> <path d=\"M10 19H3\"/> <path d=\"M15 12.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997a1 1 0 0 1-1.517-.86z\"/>",
  languages: "<path d=\"m5 8 6 6\"/> <path d=\"m4 14 6-6 2-3\"/> <path d=\"M2 5h12\"/> <path d=\"M7 2h1\"/> <path d=\"m22 22-5-10-5 10\"/> <path d=\"M14 18h6\"/>",
  captions: "<rect width=\"18\" height=\"14\" x=\"3\" y=\"5\" rx=\"2\" ry=\"2\"/> <path d=\"M7 15h4m4 0h2M7 11h2m4 0h4\"/>",
} as const;

export type IconName = keyof typeof ICONS;


/**
 * Заповнені варіанти для активного розділу меню (як у Tizen 2026 / Apple TV).
 * Деталі всередині («вирізи») малюються кольором `--icon-knock` — це тло під іконкою.
 */
export const ICONS_SOLID: Partial<Record<IconName, string>> = {
  search: "<circle cx=\"10.75\" cy=\"10.75\" r=\"6.75\" style=\"fill:none\" stroke-width=\"2.9\"/><path d=\"m15.75 15.75 4.5 4.5\" stroke-width=\"2.9\"/>",
  house: "<path d=\"M3.75 10.4 12 3.9l8.25 6.5v8.6a1.75 1.75 0 0 1-1.75 1.75H15v-5.5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5.5H5.5A1.75 1.75 0 0 1 3.75 19z\"/>",
  film: "<rect x=\"3.5\" y=\"4\" width=\"17\" height=\"16\" rx=\"3.5\"/><rect x=\"5.4\" y=\"7\" width=\"1.6\" height=\"2.2\" rx=\".6\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\"/><rect x=\"5.4\" y=\"14.8\" width=\"1.6\" height=\"2.2\" rx=\".6\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\"/><rect x=\"17\" y=\"7\" width=\"1.6\" height=\"2.2\" rx=\".6\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\"/><rect x=\"17\" y=\"14.8\" width=\"1.6\" height=\"2.2\" rx=\".6\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\"/><path d=\"M9 4.5v15M15 4.5v15\" style=\"fill:none;stroke:var(--icon-knock)\" stroke-width=\"1.4\"/>",
  tv: "<rect x=\"2.75\" y=\"6.75\" width=\"18.5\" height=\"13\" rx=\"3.25\"/><path d=\"m8.5 3 3.5 3.5L15.5 3\" style=\"fill:none\"/><path d=\"M10.6 10.6v4.8l3.9-2.4z\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\" stroke-width=\"1.2\"/>",
  smile: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9 10.25h.01M15 10.25h.01\" style=\"fill:none;stroke:var(--icon-knock)\" stroke-width=\"2.8\"/><path d=\"M8.6 14.3a4.2 4.2 0 0 0 6.8 0\" style=\"fill:none;stroke:var(--icon-knock)\"/>",
  sparkles: "<path d=\"M10 6.5c.75 3.9 2.6 5.75 6.5 6.5-3.9.75-5.75 2.6-6.5 6.5-.75-3.9-2.6-5.75-6.5-6.5 3.9-.75 5.75-2.6 6.5-6.5z\"/><path d=\"M18 2.75c.3 1.55 1.05 2.3 2.6 2.6-1.55.3-2.3 1.05-2.6 2.6-.3-1.55-1.05-2.3-2.6-2.6 1.55-.3 2.3-1.05 2.6-2.6z\"/>",
  bookmark: "<path d=\"M6.25 5.5A2.25 2.25 0 0 1 8.5 3.25h7a2.25 2.25 0 0 1 2.25 2.25v14a.9.9 0 0 1-1.4.75L12 17.3l-4.35 2.95a.9.9 0 0 1-1.4-.75z\"/>",
  settings: "<path d=\"M10.3 3.4a1.75 1.75 0 0 1 3.4 0l.2.9a1.75 1.75 0 0 0 2.4 1.2l.85-.4a1.75 1.75 0 0 1 2.4 2.4l-.4.85a1.75 1.75 0 0 0 1.2 2.4l.9.2a1.75 1.75 0 0 1 0 3.4l-.9.2a1.75 1.75 0 0 0-1.2 2.4l.4.85a1.75 1.75 0 0 1-2.4 2.4l-.85-.4a1.75 1.75 0 0 0-2.4 1.2l-.2.9a1.75 1.75 0 0 1-3.4 0l-.2-.9a1.75 1.75 0 0 0-2.4-1.2l-.85.4a1.75 1.75 0 0 1-2.4-2.4l.4-.85a1.75 1.75 0 0 0-1.2-2.4l-.9-.2a1.75 1.75 0 0 1 0-3.4l.9-.2a1.75 1.75 0 0 0 1.2-2.4l-.4-.85a1.75 1.75 0 0 1 2.4-2.4l.85.4a1.75 1.75 0 0 0 2.4-1.2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\"/>",
};
