import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { officialFor, isOfficialOffer, splitOfficial } = createRequire(import.meta.url)("../shared.js");

test("theater names map to their official seller", () => {
  assert.equal(officialFor("Gershwin Theatre"), "Broadway Direct");
  assert.equal(officialFor("Gerald Schoenfeld Theatre"), "Telecharge");
  assert.equal(officialFor("St. James Theatre"), "ATG Tickets");
  assert.equal(officialFor("New Amsterdam Theatre"), "Ticketmaster");
  assert.equal(officialFor("New York City Center Stage I"), "Manhattan Theatre Club");
  assert.equal(officialFor("New York City Center"), "New York City Center");
  assert.equal(officialFor("Daryl Roth Theatre"), "Box office");
  assert.equal(officialFor(null), "Box office");
});

test("spelling variants seen in the data still match (Dec 28 audit)", () => {
  assert.equal(officialFor("Schoenfeld Theatre"), "Telecharge");            // The Heart
  assert.equal(officialFor("Samuel J Friedman Theatre"), "Manhattan Theatre Club"); // Awake and Sing!, Montauk
  assert.equal(officialFor("Circle In The Square Theatre"), "Telecharge");
  assert.equal(officialFor("Laura Pels Theatre at the Harold and Miriam Steinberg Center for Theatre"), "Roundabout");
  assert.equal(officialFor("The Shed"), "The Shed");
});

test("the Stephen Sondheim sells on Criterion Ticketing, not Broadway Direct", () => {
  assert.equal(officialFor("Stephen Sondheim Theatre"), "Criterion Ticketing");
});

test("offers split into official sellers and third party", () => {
  const offers = [
    { seller: "Telecharge", tag: "official", officialRow: true },
    { seller: "Box office", boxOffice: true },
    { seller: "Telecharge", code: { code: "X" }, tag: "official" },
    { seller: "TodayTix" },
    { seller: "Broadway Direct" },            // a ticket site for a non-Nederlander show
    { seller: "TKTS", chance: true },
    { seller: "SeatGeek" },
  ];
  const { official, other } = splitOfficial(offers);
  assert.deepEqual(official.map((o) => o.seller), ["Telecharge", "Box office", "Telecharge"]);
  assert.deepEqual(other.map((o) => o.seller), ["TodayTix", "Broadway Direct", "TKTS", "SeatGeek"]);
  assert.equal(isOfficialOffer(undefined), false);
});

test("split works on grouped cards via a pick function", () => {
  const groups = [[{ seller: "TodayTix" }], [{ seller: "Broadway Direct", tag: "official" }, { seller: "Broadway Direct", tag: "official" }]];
  const { official, other } = splitOfficial(groups, (g) => g[0]);
  assert.equal(official.length, 1);
  assert.equal(other.length, 1);
});

test("a TKTS listing from before a show's first performance isn't that show", async () => {
  const { tktsDateOk } = createRequire(import.meta.url)("../shared.js");
  assert.equal(tktsDateOk("2027-03-02", "2026-11-25"), false); // The Heart: listed Nov 25, previews Mar 2
  assert.equal(tktsDateOk("2026-12-15", "2026-12-27"), true);  // Awake and Sing!: in previews, on the board
  assert.equal(tktsDateOk("2027-03-02", "2027-03-02"), true);  // first preview day counts
  assert.equal(tktsDateOk(null, "2026-11-25"), true);          // no dates known: keep the match
});

test("show page groups: official first, each with live prices then link-only sellers", async () => {
  const { sellerSections } = createRequire(import.meta.url)("../shared.js");
  // Awake and Sing!: no official live price, but the official sellers still get their own group.
  const secs = sellerSections(
    [[{ seller: "TKTS" }], [{ seller: "Broadway.com" }]],
    [{ seller: "Box office", boxOffice: true }, { seller: "Manhattan Theatre Club", officialRow: true, tag: "official" }, { seller: "TodayTix" }, { seller: "SeatGeek" }],
    (g) => g[0]);
  assert.deepEqual(secs.map((s) => s.key), ["official", "third"]);
  assert.equal(secs[0].live.length, 0);
  assert.deepEqual(secs[0].na.map((o) => o.seller), ["Box office", "Manhattan Theatre Club"]);
  assert.deepEqual(secs[1].live.map((g) => g[0].seller), ["TKTS", "Broadway.com"]);
  assert.deepEqual(secs[1].na.map((o) => o.seller), ["TodayTix", "SeatGeek"]);
  assert.deepEqual(sellerSections([], []), []);
});

test("Broadway.com listed prices fill the price graph only when no all-in seller exists", async () => {
  const { bdcFallback } = createRequire(import.meta.url)("../shared.js");
  const perf = { calSecs: { orch: { lo: 146, hi: 199 }, mezz: { lo: 81, hi: 120 } }, calFrom: 81 };
  assert.deepEqual(bdcFallback(false, perf), { low: 81, secs: { orch: 146, mezz: 81 } });
  assert.equal(bdcFallback(true, perf), null);                           // TodayTix etc. exist: all-in only
  assert.deepEqual(bdcFallback(false, { calFrom: 91 }), { low: 91, secs: {} }); // no sections, cheapest seat
  assert.equal(bdcFallback(false, {}), null);
  assert.equal(bdcFallback(false, null), null);
});

test("nearly flat prices read typical, not all high (Awake and Sing!: $91 most days, $81 two days)", async () => {
  const { levelOf, priceLevel } = createRequire(import.meta.url)("../shared.js");
  assert.equal(levelOf(91.35, 91, 91), "typical");
  assert.equal(levelOf(81, 91, 91), "low");
  assert.equal(levelOf(120, 91, 91), "high");
  assert.equal(levelOf(95, 100, 140), "low");   // a real range still works as before
  assert.equal(levelOf(120, 100, 140), "typical");
  assert.equal(levelOf(150, 100, 140), "high");
  const days = [81, 91, 91.35, 91, 91, 91, 81, 91, 91, 91, 102];
  assert.equal(priceLevel(91.35, days).level, "typical");
});

test("all-in coverage counts distinct performances in the window across sellers", async () => {
  const { allInCount, MIN_ALLIN_PERFS } = createRequire(import.meta.url)("../shared.js");
  const tt = ["2027-01-02 3:00 PM", "2027-01-02 8:00 PM", "2027-01-03 2:00 PM"];
  const bd = ["2027-01-02 3:00 PM", "2027-01-20 8:00 PM"]; // one repeat, one outside the window
  assert.equal(allInCount([tt, [], bd], "2027-01-02", "2027-01-16"), 2); // distinct days: Jan 2 and 3
  assert.ok(allInCount([tt, [], bd], "2027-01-02", "2027-01-16") < MIN_ALLIN_PERFS); // SIX-like: too few → Broadway.com
  assert.equal(allInCount([undefined, null], "2027-01-02", "2027-01-16"), 0);
});

test("price graph days start at the first priced day and stop where prices stop", async () => {
  const { graphDays } = createRequire(import.meta.url)("../shared.js");
  const d = (v) => ({ v });
  assert.deepEqual(graphDays([d(null), d(null), d(5), d(null), d(7), d(null)], 28).map((x) => x.v), [5, null, 7]);
  assert.equal(graphDays([d(null), d(null)]).length, 0);
  assert.equal(graphDays(Array.from({ length: 40 }, (_, i) => d(i)), 28).length, 28);
});
