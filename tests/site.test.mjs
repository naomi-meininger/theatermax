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
