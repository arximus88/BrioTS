#!/usr/bin/env bun
/**
 * Живий прогін пошуку: що віддає кожне джерело і що показує застосунок.
 *   bun scripts/search-probe.ts "Бункер" "Silo"
 *   NOREF=1 bun scripts/search-probe.ts …   — без Referer\/Cookie\/User-Agent, як браузер ТВ без проксі
 */
import "../tests/setup";
import "../tests/sources/happydom-compat";
import { setHttpTransport } from "../src/lib/net/http";
import { SOURCES, searchCorrected } from "../src/lib/sources/index";

setHttpTransport(async (url, opts) => {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.referer && !process.env.NOREF) headers.Referer = opts.referer;
  if (process.env.NOREF) for (const k of Object.keys(headers)) if (/^(referer|origin|cookie|user-agent)$/i.test(k)) delete headers[k];
  const res = await fetch(url, { method: opts.method ?? "GET", headers, body: opts.body, signal: AbortSignal.timeout(20000) });
  return { status: res.status, ok: res.ok, url: res.url || url, text: await res.text() };
});

for (const q of process.argv.slice(2)) {
  console.log(`\n=== «${q}»`);
  for (const s of SOURCES) {
    try {
      const r = await s.search(q);
      console.log(`  ${s.id.padEnd(9)} ${r.length}: ${r.slice(0, 5).map((c) => c.title).join(" | ")}`);
    } catch (e) {
      console.log(`  ${s.id.padEnd(9)} ERR ${String(e).slice(0, 100)}`);
    }
  }
  const out = await searchCorrected(q);
  console.log(`  APP ${out.cards.length}${out.correctedQuery ? ` (виправлено: ${out.correctedQuery})` : ""}: ${out.cards.slice(0, 6).map((c) => c.title).join(" | ")}`);
}
