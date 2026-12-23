// Small pure functions used by app.js, kept in their own file so tests can load them.
(function (root) {
  // Broadway Direct's API prices include its online fee, which it doesn't publish. Seen at checkout
  // (The Lost Boys and Wicked, Nov 2026), ticket prices are whole dollars and the fee is a flat step:
  //   $49, $79 → $10.75 · $86, $99 → $11.75 · $119, $125, $139 → $14 · $222, $225, $275, $299 → $21.
  // So a total ending in .75 has a $10.75 or $11.75 fee, and one ending in .00 has $14 or $21.
  // Cut-offs between steps are estimates: $80 (10.75 → 11.75) and $200 (14 → 21).
  const bdFee = (total) => {
    const cents = Math.round(total * 100) % 100;
    if (cents === 75) return total - 11.75 >= 80 ? 11.75 : 10.75;
    if (cents === 0) return total - 21 >= 200 ? 21 : 14;
    return total - 21 >= 200 ? 21 : total - 14 >= 100 ? 14 : total - 11.75 >= 80 ? 11.75 : 10.75;
  };

  // What to say when TodayTix has no price for a performance at the chosen party size.
  // tt = that show's TodayTix data; q = party size (1, 2 or 4); perfKey = "YYYY-MM-DD h:mm PM";
  // when = the time we checked, already formatted; money = price formatter.
  const ttNoPriceText = ({ tt, q, perfKey, when, money }) => {
    tt = tt || {};
    const group = q === 1 ? "single seats" : q + " seats together";
    if (tt.unchecked && (tt.unchecked[q] || []).includes(perfKey.slice(0, 10)))
      return `TodayTix's price check didn't finish for this date today, so we don't know whether it has ${group}. Check TodayTix directly.`;
    const t1 = q > 1 && tt.byQty && tt.byQty[1] && tt.byQty[1][perfKey];
    return t1
      ? `When we checked (${when}), TodayTix had single seats from ${money(t1.low)} for this performance, but no ${group}. Set Tickets to 1 to see the singles. Our TodayTix data may leave out partial-view seats, and new seats may have opened up since.`
      : `When we checked (${when}), TodayTix had no ${group} for this performance. Our TodayTix data may leave out partial-view seats, and new seats may have opened up since.`;
  };

  // Run dates for one show. Broadway.com's "Show Dates" (updated daily) or TDF's win field by field,
  // because they pick up closing notices and extensions; dates entered by hand in data/schedule.js
  // fill in what those don't list (and nowOpen, which only the hand file has).
  const mergeRunDates = (hand, auto) => {
    const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v));
    const out = { ...clean(hand), ...clean(auto) };
    return Object.keys(out).length ? out : null;
  };

  // Does a SeatGeek event title ("MJ - The Musical - New York", "Billy Crystal: 860 - New York")
  // name the same show as ours ("MJ", "860")? Equal after cleanup, or one is the other with
  // whole words added at the start or end ("Richard O'Brien's The Rocky Horror Show").
  const sgNorm = (t) => String(t).toLowerCase().replace(/\s*-\s*new york( city)?\s*$/, "").replace(/\s*-\s*the (musical|play)\b/, "")
    .replace(/\bthe (musical|play)\b/, "").replace(/\(.*?\)/g, "").replace(/^(disney'?s|the)\s+/, "")
    .replace(/[’'`:!.,]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
  const sgSameShow = (ours, theirs) => {
    const a = sgNorm(ours), b = sgNorm(theirs);
    if (!a || !b) return false;
    return a === b || b.startsWith(a + " ") || b.endsWith(" " + a) || a.startsWith(b + " ") || a.endsWith(" " + b);
  };

  const lib = { bdFee, ttNoPriceText, mergeRunDates, sgSameShow };
  if (typeof module !== "undefined" && module.exports) module.exports = lib;
  else root.TM_LIB = lib;
})(typeof window !== "undefined" ? window : this);
