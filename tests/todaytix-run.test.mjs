// Runs the whole TodayTix updater against a fake TodayTix (tests/fixtures/todaytix-fake.mjs),
// in a temporary folder, so mistakes that only show up mid-run are caught.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import vm from "node:vm";

const root = resolve(import.meta.dirname, "..");
const nyToday = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const later = addDays(nyToday, 40); // a show whose first performance is after the two-week window

test("TodayTix updater runs end to end without errors", () => {
  const dir = mkdtempSync(join(tmpdir(), "tm-tt-"));
  mkdirSync(join(dir, "data"));
  const put = (f, name, v) => writeFileSync(join(dir, "data", f), `window.${name} = ${JSON.stringify(v)};\n`);
  put("live-shows.js", "TM_LIVE", { shows: [{ slug: "now-playing", title: "Now Playing" }, { slug: "coming-soon", title: "Coming Soon" }] });
  put("extra-shows.js", "TM_EXTRA_SHOWS", []);
  put("schedules.js", "TM_SCHEDULES", { runs: { "coming-soon": { previews: later } }, shows: { "coming-soon": { from: later } } });

  const r = spawnSync(process.execPath, [join(root, "scripts/update-todaytix.mjs")], {
    cwd: dir, encoding: "utf8", env: { ...process.env, TODAYTIX_FAKE: join(root, "tests/fixtures/todaytix-fake.mjs") },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /TodayTix: \d+ calls, 0 errors/, r.stdout + r.stderr);

  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(join(dir, "data/todaytix.js"), "utf8"), ctx);
  const tt = ctx.window.TM_TODAYTIX;
  assert.equal(tt.status, "ok");

  // The show playing now has prices for 1, 2 and 4 seats, and the always-skipped date is
  // marked "not checked" instead of missing.
  const now = tt.shows["now-playing"];
  assert.deepEqual(Object.keys(now.byQty).sort(), ["1", "2", "4"]);
  const skipped = addDays(nyToday, 3);
  assert.ok(now.unchecked && now.unchecked[2].includes(skipped), "skipped date is marked not checked");
  assert.ok(!Object.keys(now.byQty[2]).some((k) => k.startsWith(skipped)));

  // The show that starts later gets its first two weeks and its far-out weeks.
  const soon = tt.shows["coming-soon"];
  assert.ok(soon.byQty[2][`${later} 7:00 PM`], "first performance has a price");
  assert.ok(soon.farWindow && soon.farWindow.from === addDays(later, 14), "far-out window starts two weeks after opening");
});
