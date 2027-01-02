import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { calendarEvents, monthGrid } = createRequire(import.meta.url)("../shared.js");

const day = (iso, extra = {}) => ({ iso, precision: "day", ...extra });
const shows = [
  { slug: "a", title: "Alpha", scene: "broadway", previews: day("2027-01-10"), opening: day("2027-02-05"), closing: day("2027-06-30") },
  { slug: "b", title: "Beta", scene: "off", previews: day("2027-01-20", { assumed: true }), opening: day("2027-02-17"), closing: null },
  { slug: "c", title: "Gamma", scene: "arts", previews: day("2027-03-01"), opening: day("2027-03-01"), closing: day("2027-03-01") },
  { slug: "d", title: "Delta", scene: "broadway", previews: null, opening: { iso: "2027-04-01", precision: "month" }, closing: null },
  { slug: "e", title: "Epsilon", scene: "broadway", previews: day("2026-10-01"), opening: day("2026-11-01"), closing: day("2027-01-03") },
];

test("events are dated, sorted, and limited to the window", () => {
  const ev = calendarEvents(shows, "2027-01-01", "2027-12-31");
  assert.deepEqual(ev.map((e) => `${e.date || e.month}:${e.kind}:${e.slug}`), [
    "2027-01-03:closing:e", "2027-01-10:previews:a", "2027-02-05:opening:a", "2027-02-17:opening:b",
    "2027-03-01:opening:c", "2027-03-01:closing:c", "2027-04:opening:d", "2027-06-30:closing:a",
  ]);
});

test("estimated previews and same-day previews are left out", () => {
  const ev = calendarEvents(shows, "2027-01-01", "2027-12-31");
  assert.ok(!ev.some((e) => e.slug === "b" && e.kind === "previews"));
  assert.ok(!ev.some((e) => e.slug === "c" && e.kind === "previews"));
});

test("month-only dates have no day but keep their month", () => {
  const d = calendarEvents(shows, "2027-01-01", "2027-12-31").find((e) => e.slug === "d");
  assert.equal(d.date, null);
  assert.equal(d.month, "2027-04");
});

test("month grid covers whole weeks and places events on their day", () => {
  const ev = calendarEvents(shows, "2027-01-01", "2027-01-31");
  const weeks = monthGrid("2027-01", ev);
  assert.equal(weeks[0][0].iso, "2026-12-27"); // Jan 1, 2027 is a Friday
  assert.equal(weeks.length, 6); // Jan 31 is a Sunday, so it starts a sixth row
  assert.ok(weeks.every((w) => w.length === 7));
  const jan10 = weeks.flat().find((d) => d.iso === "2027-01-10");
  assert.equal(jan10.events[0].slug, "a");
  assert.equal(weeks.flat().filter((d) => d.inMonth).length, 31);
});
