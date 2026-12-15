/**
 * Інлайн-іконки: лише ті, що використовує застосунок.
 * Іконки меню (search, house, film, tv, bear, torii, bookmark, settings) — власні, для BrioTS:
 * набір «Brio Soft Cut» (Astra), пошук і торії — з набору «Brio Soft» (Fable).
 * Решта — Lucide v1.88.0 (https://lucide.dev), ліцензія ISC:
 * Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
 * All other copyright (c) for Lucide are held by Lucide Contributors 2022.
 * Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee
 * is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
 */

export const ICONS = {
  search: "<circle cx=\"10.5\" cy=\"10.5\" r=\"7\"/><path d=\"m15.8 15.8 4.7 4.7\"/>",
  house: "<path d=\"M3 11Q3 9.2 4.4 8.1L10.1 3.6Q12 2.1 13.9 3.6L19.6 8.1Q21 9.2 21 11V17.4Q21 21 17.4 21H6.6Q3 21 3 17.4Z\"/><path d=\"M9 21V16A3 3 0 0 1 15 16V21\"/>",
  film: "<path d=\"M2.4 7.3Q2.4 4 5.7 4H18.3Q21.6 4 21.6 7.3V16.7Q21.6 20 18.3 20H5.7Q2.4 20 2.4 16.7Z\"/><path d=\"M2.4 10H21.6M6.4 4L10.4 10M13.6 4L17.6 10\"/>",
  tv: "<path d=\"M6 3.5H18\"/><rect x=\"2\" y=\"7.5\" width=\"20\" height=\"13\" rx=\"3.5\"/><path d=\"M10.5 11.2L14.6 14L10.5 16.8\"/>",
  bear: "<path d=\"M4.1 10A3.95 3.95 0 1 1 9.3 4.5Q12 3.8 14.7 4.5A3.95 3.95 0 1 1 19.9 10C23.5 16.5 19 21.5 12 21.5S.5 16.5 4.1 10Z\"/><path d=\"M8.5 10.6V11.7M15.5 10.6V11.7M9.3 15.5Q12 18.5 14.7 15.5\"/>",
  torii: "<path d=\"M2.5 4.2q9.5 2.6 19 0\"/><path d=\"M5 11.2h14\"/><path d=\"M8 6.6 7 20.5M16 6.6l1 13.9\"/>",
  bookmark: "<path d=\"M4.6 6Q4.6 2.8 7.8 2.8H16.2Q19.4 2.8 19.4 6V20Q19.4 22 17.7 21L12 17.5L6.3 21Q4.6 22 4.6 20Z\"/><path d=\"M9.3 9.7H14.7M12 7V12.4\"/>",
  settings: "<path d=\"M2 7H5M11 7H22M2 17H13M19 17H22\"/><circle cx=\"8\" cy=\"7\" r=\"3\"/><circle cx=\"16\" cy=\"17\" r=\"3\"/>",
  play: "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>",
  pause: "<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/> <rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/>",
  star: "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\"/>",
  sparkles: "<path d=\"M10 6.5c.75 3.9 2.6 5.75 6.5 6.5-3.9.75-5.75 2.6-6.5 6.5-.75-3.9-2.6-5.75-6.5-6.5 3.9-.75 5.75-2.6 6.5-6.5z\"/><path d=\"M18 2.75c.3 1.55 1.05 2.3 2.6 2.6-1.55.3-2.3 1.05-2.6 2.6-.3-1.55-1.05-2.3-2.6-2.6 1.55-.3 2.3-1.05 2.6-2.6z\"/>",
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
 * Малюються заливкою без обвідки; деталі всередині («вирізи») — кольором `--icon-knock`, це тло під іконкою.
 */
export const ICONS_SOLID: Partial<Record<IconName, string>> = {
  search: "<g stroke=\"currentColor\" stroke-width=\"2\"><circle cx=\"10.5\" cy=\"10.5\" r=\"7\"/><path d=\"m14.5 14.5 5.6 5.6\" style=\"fill:none\" stroke-width=\"3.4\"/><path d=\"M6.83 9.52A3.8 3.8 0 0 1 9.52 6.83\" style=\"fill:none;stroke:var(--icon-knock)\" stroke-width=\"1.8\"/></g>",
  house: "<path d=\"M3 11Q3 9.2 4.4 8.1L10.1 3.6Q12 2.1 13.9 3.6L19.6 8.1Q21 9.2 21 11V17.4Q21 21 17.4 21H6.6Q3 21 3 17.4Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\" fill=\"currentColor\"/><rect x=\"9\" y=\"12\" width=\"6\" height=\"12\" rx=\"3\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\" stroke-width=\"0\" stroke-linejoin=\"round\"/>",
  film: "<path d=\"M2.4 7.3Q2.4 4 5.7 4H18.3Q21.6 4 21.6 7.3V16.7Q21.6 20 18.3 20H5.7Q2.4 20 2.4 16.7Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\" fill=\"currentColor\"/><path d=\"M1 10H23M5.5 2.65L10.4 10M12.7 2.65L17.6 10\" style=\"fill:none;stroke:var(--icon-knock)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  tv: "<rect x=\"5\" y=\"2\" width=\"14\" height=\"3\" rx=\"1.5\"/><rect x=\"1\" y=\"6.5\" width=\"22\" height=\"15\" rx=\"4.5\"/><path d=\"M10.5 11.2L14.6 14L10.5 16.8Z\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\" stroke-width=\"2\" stroke-linejoin=\"round\"/>",
  bear: "<path d=\"M4.1 10A3.95 3.95 0 1 1 9.3 4.5Q12 3.8 14.7 4.5A3.95 3.95 0 1 1 19.9 10C23.5 16.5 19 21.5 12 21.5S.5 16.5 4.1 10Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\" fill=\"currentColor\"/><path d=\"M8.5 10.6V11.7M15.5 10.6V11.7M9.3 15.5Q12 18.5 14.7 15.5\" style=\"fill:none;stroke:var(--icon-knock)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  torii: "<g stroke=\"currentColor\" stroke-width=\"2\"><path d=\"M2.5 3.4q9.5 2.4 19 0l-.8 2.4q-8.7 1.5-17.4 0z\"/><path d=\"M4.8 12h14.4\" style=\"fill:none\" stroke-width=\"2.6\"/><path d=\"M8 7 7.2 20.3M16 7l.8 13.3\" style=\"fill:none\" stroke-width=\"3.2\"/></g>",
  bookmark: "<path d=\"M4.6 6Q4.6 2.8 7.8 2.8H16.2Q19.4 2.8 19.4 6V20Q19.4 22 17.7 21L12 17.5L6.3 21Q4.6 22 4.6 20Z\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linejoin=\"round\" fill=\"currentColor\"/><path d=\"M9.3 9.7H14.7M12 7V12.4\" style=\"fill:none;stroke:var(--icon-knock)\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  settings: "<rect x=\"1\" y=\"5.5\" width=\"22\" height=\"3\" rx=\"1.5\"/><rect x=\"1\" y=\"15.5\" width=\"22\" height=\"3\" rx=\"1.5\"/><circle cx=\"8\" cy=\"7\" r=\"4.5\"/><circle cx=\"16\" cy=\"17\" r=\"4.5\"/><circle cx=\"8\" cy=\"7\" r=\"1.5\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\" stroke-width=\"0\" stroke-linejoin=\"round\"/><circle cx=\"16\" cy=\"17\" r=\"1.5\" style=\"fill:var(--icon-knock);stroke:var(--icon-knock)\" stroke-width=\"0\" stroke-linejoin=\"round\"/>",
};
