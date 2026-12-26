// Daily price log: today's cheapest price per ticket for every performance, per seller, added to
// data/history/<slug>.json. This is the history the site's price chart and (later) its
// "buy now or wait" advice use. Runs after the price updates.
//
//   node scripts/update-price-history.mjs              # add today's snapshot from data/*.js
//   node scripts/update-price-history.mjs --backfill   # rebuild from git history (one snapshot a day)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { snapshotFrom, mergeDay, addDays } from "./lib/price-history.mjs";

const DIR = "data/history";
const FILES = { tt: ["data/todaytix.js", "TM_TODAYTIX"], ht: ["data/hellotickets.js", "TM_HELLOTICKETS"], bd: ["data/broadwaydirect.js", "TM_BD"], sched: ["data/schedules.js", "TM_SCHEDULES"] };
const KEEP_PAST_DAYS = 120;
const parse = (src, name) => { if (!src) return null; const ctx = { window: {} }; try { vm.runInNewContext(src, ctx); } catch { return null; } return ctx.window[name] || null; };
const readNow = () => Object.fromEntries(Object.entries(FILES).map(([k, [f, n]]) => [k, existsSync(f) ? parse(readFileSync(f, "utf8"), n) : null]));
const readAt = (rev) => Object.fromEntries(Object.entries(FILES).map(([k, [f, n]]) => {
  try { return [k, parse(execFileSync("git", ["show", `${rev}:${f}`], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }), n)]; } catch { return [k, null]; }
}));
const nyDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

mkdirSync(DIR, { recursive: true });
const all = {};
for (const f of readdirSync(DIR).filter((f) => f.endsWith(".json"))) all[f.slice(0, -5)] = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")).perfs || {};

const days = [];
if (process.argv.includes("--backfill")) {
  // The last commit of each New York day since the price files first appeared.
  const log = execFileSync("git", ["log", "--reverse", "--format=%H %cI", "--", ...Object.values(FILES).map(([f]) => f)], { encoding: "utf8" }).trim().split("\n");
  const last = {};
  for (const line of log) { const [h, t] = line.split(" "); last[nyDay(new Date(t))] = h; }
  for (const [day, rev] of Object.entries(last)) days.push([day, readAt(rev)]);
} else days.push([nyDay(), readNow()]);

for (const [day, data] of days) {
  const snap = snapshotFrom(data);
  for (const [slug, perfs] of Object.entries(snap)) all[slug] = mergeDay(all[slug], day, perfs, { keepFrom: addDays(day, -KEEP_PAST_DAYS) });
  console.log(`${day}: ${Object.keys(snap).length} shows, ${Object.values(snap).reduce((n, p) => n + Object.keys(p).length, 0)} performances`);
}
const index = {};
for (const [slug, perfs] of Object.entries(all)) {
  if (!Object.keys(perfs).length) continue;
  writeFileSync(`${DIR}/${slug}.json`, JSON.stringify({ slug, sellers: ["day", "todaytix", "hellotickets", "broadwaydirect", "broadwaycom"], perfs }));
  index[slug] = Object.values(perfs).reduce((d, rows) => (rows[0][0] < d ? rows[0][0] : d), "9999");
}
writeFileSync("data/history-index.js", `// Shows with a price history file (data/history/<slug>.json) and the first day tracked.\nwindow.TM_HISTORY = ${JSON.stringify({ updatedAt: new Date().toISOString(), since: index })};\n`);
console.log(`History files: ${Object.keys(index).length}`);
