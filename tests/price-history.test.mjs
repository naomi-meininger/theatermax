import { test } from "node:test";
import assert from "node:assert/strict";
import { snapshotFrom, mergeDay, bestOf, priceLevel } from "../scripts/lib/price-history.mjs";

const K = "2027-01-10 7:00 PM";
test("a snapshot takes each seller's price for each performance", () => {
  const snap = snapshotFrom({
    tt: { shows: { wicked: { byQty: { 2: { [K]: { low: 119.4 } } } } } },
    ht: { shows: { wicked: { perfs: { [K]: { byQty: { 2: 131 } } } } } },
    bd: { shows: { wicked: { perfs: { [K]: { low: 125.75 }, "2027-01-11 7:00 PM": { low: null } } } } },
    sched: { shows: { wicked: { days: { "2027-01-10": [{ t: "7:00 PM", from: 99 }] } } } },
  });
  assert.deepEqual(snap, { wicked: { [K]: { tt: 119, ht: 131, bd: 126, bdc: 99 } } });
});

test("history adds one row per day, replaces a rerun of the same day, and drops old performances", () => {
  let h = mergeDay({}, "2027-01-01", { [K]: { tt: 150 } });
  h = mergeDay(h, "2027-01-02", { [K]: { tt: 140, bd: 145 } });
  h = mergeDay(h, "2027-01-02", { [K]: { tt: 138, bd: 145 } });
  assert.deepEqual(h[K], [["2027-01-01", 150, null, null, null], ["2027-01-02", 138, null, 145, null]]);
  assert.equal(bestOf(h[K][1]), 138);
  // Too far ahead, or already past on the snapshot day: not added.
  h = mergeDay(h, "2027-01-02", { "2027-06-01 7:00 PM": { tt: 1 }, "2026-12-31 7:00 PM": { tt: 1 } });
  assert.equal(Object.keys(h).length, 1);
  // Older than keepFrom: removed.
  assert.deepEqual(mergeDay(h, "2027-05-20", {}, { keepFrom: "2027-01-20" }), {});
});

test("price level compares with the show's other performances", () => {
  const others = [100, 110, 120, 130, 140, 150, 160, 170];
  assert.equal(priceLevel(95, others).level, "low");
  assert.equal(priceLevel(135, others).level, "typical");
  assert.equal(priceLevel(165, others).level, "high");
  assert.equal(priceLevel(120, [100, 120, 140]), null); // too few to compare
});
