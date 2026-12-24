// Daily Hellotickets prices from the Hellotickets Discovery API (affiliate API access granted
// by Mihai Cojocaru, Head of Affiliates, Dec 23 2026; comparison sites approved, fees may be
// shown). Per Hellotickets: send "Accept-Language: en-GB" and "X-Currency: USD" to get the
// final price per ticket as charged at checkout on the US site.
//
// Steps: find New York's city id, list theatre performances (category 3) for the next 13 days,
// match them to our shows, then read each matched performance's live tickets
// (GET v1/tickets/{id}; the docs say only that endpoint is real time) for the lowest price
// overall, per section, and per party size. Every link carries our affiliate tracking.
//
// HT_INSPECT=1 prints sample responses (never the key) and writes nothing.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import vm from "node:vm";
import { sameShow, addDays } from "./lib/todaytix-helpers.mjs";
import { withTracking, perfKey, summarizeTickets } from "./lib/hellotickets-helpers.mjs";

const KEY = process.env.HELLOTICKETS_API_KEY;
const BASE = process.env.HELLOTICKETS_API_URL || "https://api-live.hellotickets.com/";
const INSPECT = !!process.env.HT_INSPECT;
const OUT = "data/hellotickets.js";
const MAX_TICKET_CALLS = 1500, PAUSE_MS = 250;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const load = (file, name) => { if (!existsSync(file)) return null; const ctx = { window: {} }; vm.runInNewContext(readFileSync(file, "utf8"), ctx); return ctx.window[name] || null; };
const write = (o) => writeFileSync(OUT, `// Hellotickets prices (per ticket, fees included, USD) from the Hellotickets Discovery API. Updated daily.\nwindow.TM_HELLOTICKETS = ${JSON.stringify(o)};\n`);

const prev = load(OUT, "TM_HELLOTICKETS") || { shows: {} };
const live = load("data/live-shows.js", "TM_LIVE") || { shows: [] };
const extra = load("data/extra-shows.js", "TM_EXTRA_SHOWS") || [];
const ours = [...live.shows, ...(Array.isArray(extra) ? extra : [])].filter((s) => s.slug && s.title);
const from = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }), to = addDays(from, 13);
const now = new Date().toISOString();

if (!KEY) { console.log("No HELLOTICKETS_API_KEY secret: skipping."); if (!INSPECT) write({ ...prev, status: "no-key", lastAttemptAt: now }); process.exit(0); }

let calls = 0;
async function get(path, tries = 3) {
  for (let i = 0; ; i++) {
    calls++;
    const r = await fetch(new URL(path, BASE), { headers: { "X-Public-Key": KEY, "Accept-Language": "en-GB", "X-Currency": "USD", Accept: "application/json" } });
    if (r.ok) return r.json();
    const body = (await r.text()).slice(0, 300);
    if ((r.status === 429 || r.status >= 500) && i < tries - 1) { await sleep(2000 * 2 ** i); continue; }
    throw new Error(`${path.split("?")[0]}: HTTP ${r.status} ${body}`);
  }
}
const pages = async (path, key) => { const all = []; for (let page = 1; page <= 50; page++) { const j = await get(`${path}&limit=100&page=${page}`); const items = j[key] || []; all.push(...items); if (items.length < 100) break; await sleep(PAUSE_MS); } return all; };

try {
  const cities = await pages("v1/cities?country_code=USA", "cities").catch(() => []);
  const nyc = cities.find((c) => /^new york( city)?$/i.test(c.name)) || { id: 1 };
  const perfs = await pages(`v1/performances?city_id=${nyc.id}&category_id=3&local_date_from=${from}&local_date_to=${to}&is_sellable=true`, "performances");
  console.log(`Hellotickets: New York city_id ${nyc.id}; ${perfs.length} theatre performances ${from}..${to}.`);

  // Match each performance to one of our shows by its main performer's name (or the performance name).
  const nameOf = (p) => ((p.performers || []).find((x) => x.is_main) || (p.performers || [])[0] || {}).name || p.name || "";
  const matched = [], unmatched = new Set();
  for (const p of perfs) {
    const s = ours.find((o) => sameShow(o.title, nameOf(p)) || sameShow(o.title, p.name || ""));
    if (s) matched.push({ s, p }); else unmatched.add(nameOf(p));
  }
  console.log(`Matched ${matched.length} performances to ${new Set(matched.map((m) => m.s.slug)).size} of our shows. Not ours: ${[...unmatched].slice(0, 40).join(" | ")}`);

  if (INSPECT) {
    const m = matched[0] || { p: perfs[0] };
    console.log("Sample performance:", JSON.stringify(m.p).slice(0, 1500));
    if (m.p) { const t = await get(`v1/tickets/${m.p.id}`); console.log(`Sample tickets (${(t.tickets || []).length}):`, JSON.stringify((t.tickets || []).slice(0, 4)).slice(0, 2000)); console.log("Check on site:", m.p.url); }
    process.exit(0);
  }

  // Nearest dates first, so the cap (if ever reached) drops the farthest performances.
  matched.sort((a, b) => String(a.p.start_date && a.p.start_date.date_time).localeCompare(String(b.p.start_date && b.p.start_date.date_time)));
  const out = { status: "ok", updatedAt: now, lastAttemptAt: now, window: { from, to }, shows: {} };
  let ticketCalls = 0, failed = 0;
  for (const { s, p } of matched) {
    const sd = p.start_date || {};
    if (sd.date_tba || sd.time_tba || !sd.local_date || !sd.local_time) continue;
    if (ticketCalls >= MAX_TICKET_CALLS) break;
    ticketCalls++;
    let t;
    try { t = await get(`v1/tickets/${p.id}`); } catch (e) { failed++; console.error(`${s.slug} ${sd.local_date}: ${e.message}`); continue; }
    await sleep(PAUSE_MS);
    const sum = summarizeTickets(t.tickets);
    if (!sum) continue;
    const show = (out.shows[s.slug] ||= { perfs: {} });
    show.perfs[perfKey(sd.local_date, sd.local_time)] = { ...sum, url: withTracking(p.url) };
  }
  console.log(`Hellotickets: ${calls} calls, ${ticketCalls} ticket lookups, ${failed} failed, prices for ${Object.keys(out.shows).length} shows.`);
  write(out);
} catch (e) {
  console.error("Hellotickets update failed:", e.message);
  if (!INSPECT) write({ ...prev, status: "error", lastAttemptAt: now });
  process.exit(INSPECT ? 1 : 0);
}
