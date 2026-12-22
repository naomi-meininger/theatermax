import { test } from "node:test";
import assert from "node:assert/strict";
import { secId, sameShow, to12, addDays, makeAsker, perfsFrom, MAX_DEPTH } from "../scripts/lib/todaytix-helpers.mjs";

const noWait = async () => {};

test("section codes map to our sections", () => {
  assert.equal(secId("ORCH"), "orch");
  assert.equal(secId("ORCHST"), "orch");
  assert.equal(secId("FMEZZ"), "mezz");
  assert.equal(secId("RMEZZ"), "rmezz");
  assert.equal(secId("Rear Mezzanine"), "rmezz");
  assert.equal(secId("BALC"), "balc");
  assert.equal(secId("BOXL"), "box");
  assert.equal(secId("Onstage Seating"), "stage");
  assert.equal(secId("Standing Room"), null);
});

test("show titles match across sites", () => {
  assert.ok(sameShow("Hamilton", "Hamilton (Broadway)"));
  assert.ok(sameShow("The Lion King", "Disney's The Lion King".replace("Disney's ", "")));
  assert.ok(sameShow("Operation Mincemeat", "Operation Mincemeat: A New Musical"));
  assert.ok(!sameShow("Chicago", "Chess"));
});

test("times and dates", () => {
  assert.equal(to12("1900"), "7:00 PM");
  assert.equal(to12("1400"), "2:00 PM");
  assert.equal(to12("0000"), "12:00 AM");
  assert.equal(to12("1200"), "12:00 PM");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-03-07", 1), "2027-03-08"); // daylight saving week
});

test("a skipped date is asked again and recorded once it comes back", async () => {
  const calls = [];
  const call = async ({ startDate, endDate }) => {
    calls.push(`${startDate}..${endDate}`);
    if (startDate !== endDate) return { results: [{ date: "2027-01-05", time: "1900", cheapest: 80 }], performancesNotSearched: [{ date: "2027-01-06T19:00" }] };
    return { results: [{ date: startDate, time: "1900", cheapest: 95 }] };
  };
  const a = makeAsker({ call, wait: noWait });
  await a.ask("2027-01-05", "2027-01-11");
  assert.deepEqual(calls, ["2027-01-05..2027-01-11", "2027-01-06..2027-01-06"]);
  assert.equal(a.unchecked.size, 0);
  assert.deepEqual(Object.keys(perfsFrom(a.results)), ["2027-01-05 7:00 PM", "2027-01-06 7:00 PM"]);
});

test("a date TodayTix keeps skipping is marked not checked, not 'no seats'", async () => {
  let n = 0;
  const call = async () => { n++; return { results: [], performancesNotSearched: ["2027-01-06"] }; };
  const waits = [];
  const a = makeAsker({ call, wait: async (ms) => { waits.push(ms); } });
  await a.ask("2027-01-05", "2027-01-11");
  assert.equal(n, MAX_DEPTH + 1);
  assert.deepEqual(waits, [2000, 4000, 8000, 16000]);
  assert.deepEqual([...a.unchecked], ["2027-01-06"]);
});

test("an ask that keeps failing marks its whole range not checked", async () => {
  const a = makeAsker({ call: async () => { throw new Error("timeout"); }, wait: noWait });
  await a.ask("2027-01-05", "2027-01-07");
  assert.deepEqual([...a.unchecked].sort(), ["2027-01-05", "2027-01-06", "2027-01-07"]);
});

test("throttling stops the run instead of retrying", async () => {
  const a = makeAsker({ call: async () => { throw new Error("tools/call: throttled, giving up"); }, wait: noWait });
  await assert.rejects(a.ask("2027-01-05", "2027-01-07"), /throttled/);
});

test("'No performances' and 'Show not found' are not errors or unchecked dates", async () => {
  for (const msg of ["No performances found", "compare_prices: Show not found"]) {
    let n = 0;
    const a = makeAsker({ call: async () => { n++; throw new Error(msg); }, wait: noWait });
    await a.ask("2027-01-05", "2027-01-07");
    assert.equal(a.unchecked.size, 0, msg);
    assert.equal(n, 1, `${msg}: asked once, not retried`);
  }
});

test("prices are read per performance, cheapest per section", () => {
  const perfs = perfsFrom([
    { date: "2027-01-05T00:00", time: "1900", cheapest: 79, median: 120, mostExpensive: 300,
      sections: [{ name: "ORCH", cheapest: 150 }, { name: "ORCHST", cheapest: 140 }, { name: "RMEZZ", cheapest: 79 }],
      cheapestBlock: { section: "RMEZZ", row: "K" } },
    { date: "2027-01-05T00:00", time: "1900", cheapest: 10 }, // duplicate: ignored
    { date: "2027-01-06", time: "1400", cheapest: null },      // no price: not a performance with seats
  ]);
  assert.deepEqual(Object.keys(perfs), ["2027-01-05 7:00 PM"]);
  const p = perfs["2027-01-05 7:00 PM"];
  assert.equal(p.low, 79);
  assert.deepEqual(p.secs, { orch: 140, rmezz: 79 });
  assert.deepEqual(p.best, { sec: "rmezz", row: "K", url: null });
});
