import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { bdFee, ttNoPriceText } = createRequire(import.meta.url)("../shared.js");

test("Broadway Direct fee steps match checkout", () => {
  // Totals seen at checkout (ticket + fee).
  assert.equal(bdFee(49 + 10.75), 10.75);
  assert.equal(bdFee(79 + 10.75), 10.75);
  assert.equal(bdFee(86 + 11.75), 11.75);
  assert.equal(bdFee(99 + 11.75), 11.75);
  assert.equal(bdFee(119 + 14), 14);
  assert.equal(bdFee(139 + 14), 14);
  assert.equal(bdFee(222 + 21), 21);
  assert.equal(bdFee(299 + 21), 21);
});

const money = (n) => "$" + n;
const base = { q: 2, perfKey: "2027-01-06 7:00 PM", when: "Jan 6, 6:23 AM", money };

test("a date TodayTix didn't finish checking says so, not 'no seats'", () => {
  const t = ttNoPriceText({ ...base, tt: { unchecked: { 2: ["2027-01-06"] }, byQty: { 1: {} } } });
  assert.match(t, /didn't finish/);
  assert.doesNotMatch(t, /had no/);
});

test("singles but no pairs points to the singles", () => {
  const t = ttNoPriceText({ ...base, tt: { byQty: { 1: { "2027-01-06 7:00 PM": { low: 89 } }, 2: {} } } });
  assert.match(t, /single seats from \$89/);
  assert.match(t, /no 2 seats together/);
  assert.match(t, /partial-view/);
});

test("no seats at all", () => {
  const t = ttNoPriceText({ ...base, tt: { byQty: { 1: {}, 2: {} } } });
  assert.match(t, /had no 2 seats together/);
});

test("'unchecked' for another party size doesn't count", () => {
  const t = ttNoPriceText({ ...base, tt: { unchecked: { 4: ["2027-01-06"] }, byQty: {} } });
  assert.match(t, /had no 2 seats together/);
});

const { mergeRunDates } = createRequire(import.meta.url)("../shared.js");

test("Broadway.com's run dates win over hand-entered ones, field by field", () => {
  // Galileo: the hand file had only opening night, so its closing date was ignored.
  assert.deepEqual(mergeRunDates({ opening: "2026-12-06" }, { previews: "2026-11-10", opening: "2026-12-06", closing: "2027-01-24" }),
    { opening: "2026-12-06", previews: "2026-11-10", closing: "2027-01-24" });
  // An extension on Broadway.com beats an old hand-entered closing date.
  assert.equal(mergeRunDates({ closing: "2026-11-08" }, { closing: "2027-01-03" }).closing, "2027-01-03");
  // Hand-entered dates fill gaps, and nowOpen is kept.
  assert.deepEqual(mergeRunDates({ nowOpen: true, closing: "2027-05-02" }, { opening: "2026-10-01", closing: null }),
    { nowOpen: true, closing: "2027-05-02", opening: "2026-10-01" });
  assert.equal(mergeRunDates(undefined, null), null);
});

const { sgSameShow } = createRequire(import.meta.url)("../shared.js");

test("SeatGeek event titles match our shows", () => {
  // Titles as SeatGeek's API returns them (Dec 2026).
  for (const [ours, theirs] of [
    ["Hamilton", "Hamilton - New York"],
    ["MJ", "MJ - The Musical - New York"],
    ["Chicago", "Chicago - The Musical - New York"],
    ["Buena Vista Social Club", "Buena Vista Social Club - The Musical - New York"],
    ["& Juliet", "& Juliet - New York"],
    ["860", "Billy Crystal: 860 - New York"],
    ["The Rocky Horror Show", "Richard O'Brien's The Rocky Horror Show - New York"],
    ["August Wilson’s Seven Guitars", "Seven Guitars - New York"],
    ["The Lion King", "Disney's The Lion King - New York"],
    ["A Christmas Carol", "A Christmas Carol - New York City"],
  ]) assert.ok(sgSameShow(ours, theirs), `${ours} ↔ ${theirs}`);
  for (const [ours, theirs] of [
    ["A Christmas Carol", "A Drunk Christmas Carol - New York"],
    ["A Christmas Carol", "A Kidman Carol - New York"],
    ["Six", "Sixteen Candles - New York"],
  ]) assert.ok(!sgSameShow(ours, theirs), `${ours} ≠ ${theirs}`);
});

const { historyChart, priceLevel: sitePriceLevel } = createRequire(import.meta.url)("../shared.js");

test("history chart uses all-in prices and says the change since a week ago", () => {
  const rows = [["2027-01-01", 150, null, 160, 120], ["2027-01-05", 140, null, 150, 118], ["2027-01-09", 132, 90, 140, 115]];
  const html = historyChart(rows);
  assert.match(html, /<svg/);
  // Hellotickets ($90) only appears on the last day, so it's left out: no fake $60 drop.
  assert.match(html, /TodayTix, Broadway Direct \(cheapest\)|TodayTix and Broadway Direct \(cheapest\): <b>\$132<\/b> today, down \$18 since Jan 1/);
  assert.match(html, /on TodayTix and Broadway Direct, fees included/);
  // Only Broadway.com prices: falls back to its listed price.
  assert.match(historyChart([["2027-01-01", null, null, null, 99], ["2027-01-02", null, null, null, 89]]), /Broadway.com's lowest listed price/);
  assert.equal(historyChart([["2027-01-01", 150, null, null, null]]), "");
});

test("the site's price level matches the updater's", () => {
  assert.equal(sitePriceLevel(95, [100, 110, 120, 130, 140, 150]).level, "low");
});

const { buyAdvice } = createRequire(import.meta.url)("../shared.js");

test("buy now or wait reads how prices moved before past performances", () => {
  const mk = (day, early, late) => [[`2027-01-0${day - 6}`, early, null, null, null], [`2027-01-0${day - 1}`, late, null, null, null]];
  const rising = { "2027-01-07 7:00 PM": mk(7, 100, 120), "2027-01-08 7:00 PM": mk(8, 100, 115), "2027-01-09 7:00 PM": mk(9, 100, 110), "2027-01-09 2:00 PM": mk(9, 100, 125) };
  assert.deepEqual(buyAdvice(rising, "2027-01-09"), { verdict: "buy", pct: 20, n: 4 });
  const falling = Object.fromEntries(Object.entries(rising).map(([k, r]) => [k, r.map((x, i) => (i ? [x[0], 80, null, null, null] : x))]));
  assert.equal(buyAdvice(falling, "2027-01-09").verdict, "wait");
  assert.deepEqual(buyAdvice({ "2027-01-07 7:00 PM": mk(7, 100, 120) }, "2027-01-09"), { verdict: null, n: 1 });
});

const L = createRequire(import.meta.url)("../shared.js");

test("a show card's 'from' price is the cheapest all-in price, named by seller", () => {
  const today = "2027-01-05";
  const tt = { byQty: { 2: { "2027-01-04 7:00 PM": { low: 40 }, "2027-01-06 7:00 PM": { low: 99 } } } }; // Jan 4 is past
  const ht = { perfs: { "2027-01-07 7:00 PM": { byQty: { 2: 89 } } } };
  const bd = { perfs: { "2027-01-08 7:00 PM": { low: 120 } } };
  assert.deepEqual(L.cardFrom({ tt, ht, bd, bdcFrom: 50 }, today), { v: 89, src: "Hellotickets" });
  assert.deepEqual(L.cardFrom({ tt, codes: [{ from: 79, code: "SAVE" }] }, today), { v: 79, src: "code SAVE" });
  // Broadway.com's listed price only when no seller with live prices has the show.
  assert.deepEqual(L.cardFrom({ bdcFrom: 64 }, today), { v: 64, src: "Broadway.com (listed)" });
  assert.equal(L.cardFrom({}, today), null);
});

test("Sold on: which sellers sell a show", () => {
  const f = { tt: false, todaytixUrl: null, onSale: true, bdcUrl: "https://www.broadway.com/shows/x/", bdcFrom: 64, ht: true, tkts: false, official: "Telecharge", bd: false };
  assert.ok(L.sellsOn("Broadway.com", f));
  assert.ok(L.sellsOn("Hellotickets", f));
  assert.ok(L.sellsOn("Telecharge", f));
  assert.ok(!L.sellsOn("TodayTix", f));
  assert.ok(!L.sellsOn("Broadway Direct", f));
  assert.ok(L.sellsOn("Broadway Direct", { ...f, bd: true })); // Broadway Direct also sells some non-Nederlander shows
  assert.ok(!L.sellsOn("Broadway.com", { ...f, bdcFrom: null }));
});

test("price graph stops where prices stop", () => {
  assert.deepEqual(L.trimDays([{ v: 1 }, { v: null }, { v: 2 }, { v: null }, { v: null }]).length, 3);
  assert.deepEqual(L.trimDays([{ v: null }]), []);
});

test("buy now or wait: no forecast for tonight or tomorrow", () => {
  assert.equal(L.adviceText({ verdict: "buy", pct: 20, n: 5 }, 0, "2027-02-01").title, "Tonight");
  assert.equal(L.adviceText({ verdict: "buy", pct: 20, n: 5 }, 1, "2027-02-01").title, "Tomorrow");
  const t = L.adviceText({ verdict: "buy", pct: 20, n: 5 }, 9, "2027-02-01");
  assert.equal(t.title, "Buy now");
  assert.match(t.body, /gone up about 20%/);
  assert.doesNotMatch(t.note, /holiday/); // holiday caveat ends Jan 12
  assert.match(L.adviceText({ verdict: "wait", pct: -10, n: 5 }, 9, "2027-01-02").note, /holiday weeks/);
  assert.match(L.adviceText({ verdict: null, n: 2 }, 9, "2027-02-01").body, /2 of 4/);
});
