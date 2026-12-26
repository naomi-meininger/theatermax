import { test } from "node:test";
import assert from "node:assert/strict";
import { withTracking, perfKey, summarizeTickets } from "../scripts/lib/hellotickets-helpers.mjs";

test("every Hellotickets link carries the affiliate tracking once", () => {
  assert.equal(withTracking("https://www.hellotickets.com/new-york/wicked/p-123"), "https://www.hellotickets.com/new-york/wicked/p-123?tap_a=141252-18675a&tap_s=10707470-22286a");
  assert.equal(withTracking("https://www.hellotickets.com/x?lang=en"), "https://www.hellotickets.com/x?lang=en&tap_a=141252-18675a&tap_s=10707470-22286a");
  assert.equal(withTracking("https://www.hellotickets.com/x?tap_a=old&tap_s=old"), "https://www.hellotickets.com/x?tap_a=141252-18675a&tap_s=10707470-22286a");
  assert.match(withTracking(null), /^https:\/\/www\.hellotickets\.com\/\?tap_a=/);
});

test("performance keys match ours", () => {
  assert.equal(perfKey("2026-12-26", "19:30"), "2026-12-26 7:30 PM");
  assert.equal(perfKey("2026-12-26", "14:00:00"), "2026-12-26 2:00 PM");
});

test("tickets are summarized per section and party size", () => {
  const s = summarizeTickets([
    { section: "Orchestra", ticket_price: 189, valid_splits: [1, 2] },
    { section: "Rear Mezzanine", ticket_price: 99, valid_splits: [2, 4] },
    { section: "Mezzanine", ticket_price: 129, quantity: 1 },
    { section: "Orchestra", ticket_price: 0 },
  ]);
  assert.equal(s.low, 99);
  assert.equal(s.high, 189);
  assert.equal(s.listings, 3);
  assert.deepEqual(s.secs, { orch: 189, rmezz: 99, mezz: 129 });
  assert.deepEqual(s.byQty, { 1: 129, 2: 99, 4: 99 });
  assert.deepEqual(s.secsByQty, { 1: { orch: 189, mezz: 129 }, 2: { orch: 189, rmezz: 99 }, 4: { rmezz: 99 } });
  assert.equal(summarizeTickets([]), null);
});
