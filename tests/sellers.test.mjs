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
