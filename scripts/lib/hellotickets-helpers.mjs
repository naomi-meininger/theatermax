// Pure helpers for the Hellotickets updater, kept here so tests can import them.
import { secId, to12 } from "./todaytix-helpers.mjs";

// Affiliate tracking Hellotickets asked us to add to every link (Mihai Cojocaru, Dec 23 2026).
export const TRACKING = "tap_a=141252-18675a&tap_s=10707470-22286a";
export const withTracking = (url) => {
  if (!url) return "https://www.hellotickets.com/?" + TRACKING;
  const u = String(url).replace(/[?&]tap_[as]=[^&]*/g, "");
  return u + (u.includes("?") ? "&" : "?") + TRACKING;
};

// "2026-12-26" + "19:30" → "2026-12-26 7:30 PM" (our performance key).
export const perfKey = (localDate, localTime) => `${localDate} ${to12(String(localTime || "").replace(":", "").slice(0, 4).padStart(4, "0"))}`;

// One performance's tickets → lowest price per ticket overall, per section, and for each party
// size a group can be bought in (valid_splits). Prices are per ticket, fees included.
export function summarizeTickets(tickets, qtys = [1, 2, 4]) {
  const ok = (tickets || []).filter((t) => Number.isFinite(+t.ticket_price) && +t.ticket_price > 0);
  if (!ok.length) return null;
  const secs = {}, byQty = {}, secsByQty = {};
  let low = Infinity, high = 0;
  for (const t of ok) {
    const p = +t.ticket_price;
    low = Math.min(low, p); high = Math.max(high, p);
    const k = secId(t.section || t.category || "");
    if (k && (secs[k] == null || p < secs[k])) secs[k] = p;
    const splits = Array.isArray(t.valid_splits) && t.valid_splits.length ? t.valid_splits.map(Number) : [Number(t.quantity) || 1];
    for (const q of qtys) {
      if (!splits.includes(q)) continue;
      if (byQty[q] == null || p < byQty[q]) byQty[q] = p;
      if (k) { const m = (secsByQty[q] ||= {}); if (m[k] == null || p < m[k]) m[k] = p; }
    }
  }
  return { low, high, listings: ok.length, secs, byQty, secsByQty };
}
