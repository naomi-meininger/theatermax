// Pure helpers for the TodayTix updater, kept here so tests can import them without
// calling TodayTix.

export const norm = (t) => String(t).toLowerCase().replace(/&#x?[0-9a-f]+;/gi, "'").replace(/\((the met|encores!?|nycb)\)/g, "")
  .replace(/\b(on|off)[- ]broadway\b/g, "").replace(/\bthe musical\b|\bthe play\b|\bbroadway\b/g, "")
  .replace(/[’'`]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/^the /, "").trim();
export const sameShow = (a, b) => { const x = norm(a), y = norm(b); return x === y || (Math.min(x.length, y.length) >= 6 && (x.startsWith(y) || y.startsWith(x))); };

// TodayTix section codes (ORCH, ORCHST, FMEZZ, RMEZZ, BALC, BOXL…) → our section ids.
export const secId = (name) => { const n = String(name).toUpperCase();
  if (/STAGE/.test(n)) return "stage"; if (/^R(EAR)?\s*MEZ/.test(n)) return "rmezz"; if (/BOX|LOGE/.test(n)) return "box"; if (/BALC|GALL/.test(n)) return "balc";
  if (/MEZ|DRESS|CIRCLE|TIER/.test(n)) return "mezz"; if (/ORCH|ORC|STALL|PARQ|PARTERRE|PIT/.test(n)) return "orch"; return null; };
export const to12 = (hhmm) => { const h = +hhmm.slice(0, 2), m = hhmm.slice(2); return `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`; };
export const addDays = (isoDay, n) => { const d = new Date(isoDay + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export const MAX_DEPTH = 4;
// Asks compare_prices for a date range. Skipped dates are asked again one day at a time,
// waiting longer each round (2s, 4s, 8s, 16s). Dates still skipped after that, or whose
// ask kept failing, go in `unchecked`, so the site never reads them as "no seats".
// `call(args)` runs one compare_prices request; `wait(ms)` sleeps.
export function makeAsker({ call, wait, stats = { skipped: 0 }, log = () => {} }) {
  const results = [], unchecked = new Set();
  const ask = async (a, b, depth = 0) => {
    let r;
    try { r = await call({ startDate: a, endDate: b }); }
    catch (e) {
      if (/No performances|Show not found/i.test(e.message)) return; // TodayTix doesn't sell it then
      if (/denied|throttled/.test(e.message)) throw e;
      if (depth < MAX_DEPTH) { await wait(2000 * 2 ** depth); return ask(a, b, depth + 1); }
      log(`${a}..${b} not checked after ${MAX_DEPTH + 1} tries: ${e.message.slice(0, 200)}`);
      for (let d = a; d <= b; d = addDays(d, 1)) unchecked.add(d);
      return;
    }
    results.push(...(r.results || []));
    const missed = [...new Set((r.performancesNotSearched || []).map((x) => String(x.date || x).slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
    if (!missed.length) return;
    stats.skipped += missed.length;
    if (depth >= MAX_DEPTH) { missed.forEach((d) => unchecked.add(d)); return; }
    await wait(2000 * 2 ** depth);
    for (const d of missed) await ask(d, d, depth + 1);
  };
  return { ask, results, unchecked };
}

// Turns compare_prices results into { "YYYY-MM-DD h:mm PM": {low, med, high, secs, best, deal} }.
export function perfsFrom(results) {
  const seen = new Set(), perfs = {};
  for (const p of results) {
    const pk = p.date + p.time; if (seen.has(pk)) continue; seen.add(pk);
    if (!p.date || !p.time || p.cheapest == null) continue;
    const secs = {};
    for (const x of p.sections || []) { const k = secId(x.name); if (k && x.cheapest != null && (secs[k] == null || x.cheapest < secs[k])) secs[k] = x.cheapest; }
    perfs[`${p.date.slice(0, 10)} ${to12(String(p.time).padStart(4, "0"))}`] = {
      low: p.cheapest, med: p.median ?? null, high: p.mostExpensive ?? null, secs,
      best: p.cheapestBlock ? { sec: secId(p.cheapestBlock.section), row: p.cheapestBlock.row || null, url: p.cheapestBlock.seatingPlanUrl || null } : null,
      deal: !!(p.discount || p.promotion),
    };
  }
  return perfs;
}
