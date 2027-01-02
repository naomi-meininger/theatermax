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

  // Low / typical / high vs the show's other performances (same rule as scripts/lib/price-history.mjs).
  const priceLevel = (price, others) => {
    const v = others.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
    if (!Number.isFinite(price) || v.length < 5) return null;
    const q = (f) => { const i = (v.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return v[lo] + (v[hi] - v[lo]) * (i - lo); };
    const p25 = Math.round(q(0.25)), p75 = Math.round(q(0.75));
    return { level: levelOf(price, p25, p75), p25, p75, n: v.length, min: v[0], max: v[v.length - 1] };
  };
  // Where a price sits against the usual range (p25–p75, whole dollars). Prices within 2% (at least
  // $1) of the range count as inside it, so when nearly every date costs the same ($91 vs $91.35),
  // those dates read "typical" instead of all "high", and only real outliers get low or high.
  function levelOf(price, p25, p75) {
    const eps = Math.max(1, 0.02 * p75);
    if (p75 - p25 <= eps) return price < p25 - eps ? "low" : price > p75 + eps ? "high" : "typical";
    return price <= p25 + 0.5 ? "low" : price >= p75 - 0.5 ? "high" : "typical";
  }

  // A small chart of one performance's cheapest price by day. rows = [[day, tt, ht, bd, bdc], ...].
  // Uses the all-in sellers when they have at least two days; otherwise Broadway.com's listed price.
  const historyChart = (rows, { money = (n) => "$" + Math.round(n) } = {}) => {
    if (!rows || rows.length < 2) return "";
    // Only sellers tracked on (nearly) every day, so a seller joining or leaving isn't read as a price change.
    const NAMES = { 1: "TodayTix", 2: "Hellotickets", 3: "Broadway Direct" };
    const steady = [1, 2, 3].filter((i) => rows.filter((r) => r[i] != null).length >= Math.max(2, Math.ceil(rows.length * 0.8)));
    const allIn = steady.length ? rows.map((r) => { const v = steady.map((i) => r[i]).filter((x) => x != null); return [r[0], v.length ? Math.min(...v) : null]; }).filter((x) => x[1] != null) : [];
    const bdc = rows.map((r) => [r[0], r[4]]).filter((x) => x[1] != null);
    const names = steady.map((i) => NAMES[i]);
    const who = names.length > 1 ? names.slice(0, -1).join(", ") + (names.length > 2 ? "," : "") + " and " + names[names.length - 1] : names[0];
    const [pts, label, head] = allIn.length >= 2 ? [allIn, `Cheapest price on ${who}, fees included`, `${who}${names.length > 1 ? " (cheapest)" : ""}`] : bdc.length >= 2 ? [bdc, "Broadway.com's lowest listed price", "Broadway.com (listed price)"] : [null];
    if (!pts) return "";
    const W = 280, H = 64, pad = 6, vals = pts.map((p) => p[1]), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
    const x = (i) => pad + (i * (W - 2 * pad)) / (pts.length - 1), y = (v) => H - pad - ((v - lo) * (H - 2 * pad)) / span;
    const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(" ");
    const last = pts[pts.length - 1], d7 = new Date(last[0] + "T12:00:00Z"); d7.setUTCDate(d7.getUTCDate() - 7);
    const ref = [...pts].reverse().find((p) => p[0] <= d7.toISOString().slice(0, 10)) || pts[0];
    const diff = Math.round(last[1] - ref[1]);
    const fmtDay = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    const change = diff === 0 ? `no change since ${fmtDay(ref[0])}` : `${diff < 0 ? "down" : "up"} ${money(Math.abs(diff))} since ${fmtDay(ref[0])}`;
    return `<div class="hist"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label} for this performance, ${fmtDay(pts[0][0])} to ${fmtDay(last[0])}: ${money(pts[0][1])} to ${money(last[1])}">` +
      `<path d="${line}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>` +
      pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p[1]).toFixed(1)}" r="${i === pts.length - 1 ? 3.5 : 2}" fill="currentColor"><title>${fmtDay(p[0])}: ${money(p[1])}</title></circle>`).join("") +
      `</svg><div class="hist-text">Price history · ${head}: <b>${money(last[1])}</b> today, ${change}<br><span>${label}, tracked since ${fmtDay(pts[0][0])}${names.length < 3 && allIn.length >= 2 ? ". Other sellers join the chart once we have a week of their prices" : ""}</span></div></div>`;
  };

  // "Buy now or wait?": how this show's prices moved as past performances got close, from our
  // daily history. For each performance already played (or today), compare its price a week or
  // more out with its price 0–1 days out (TodayTix, the seller tracked longest; Broadway Direct
  // if TodayTix has none). Needs 4+ such performances; says how many it's based on.
  const buyAdvice = (perfs, today) => {
    const days = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);
    const ratios = [];
    for (const [key, rows] of Object.entries(perfs || {})) {
      const d = key.slice(0, 10);
      if (d > today) continue;
      for (const col of [1, 3]) {
        const pts = rows.filter((r) => r[col] != null).map((r) => ({ before: days(r[0], d), v: r[col] }));
        const early = pts.filter((p) => p.before >= 5).sort((a, b) => b.before - a.before)[0];
        const late = pts.filter((p) => p.before <= 1).sort((a, b) => a.before - b.before)[0];
        if (early && late) { ratios.push(late.v / early.v); break; }
      }
    }
    if (ratios.length < 4) return { verdict: null, n: ratios.length };
    ratios.sort((a, b) => a - b);
    const med = ratios[Math.floor(ratios.length / 2)], pct = Math.round((med - 1) * 100);
    const verdict = pct <= -5 ? "wait" : pct >= 5 ? "buy" : "steady";
    return { verdict, pct, n: ratios.length };
  };

  // A show card's "from" price: the cheapest all-in price per ticket for any performance from
  // today on (TodayTix and Hellotickets for 2 together, Broadway Direct, verified codes), named
  // by seller; Broadway.com's listed price only when none of those has the show.
  const cardFrom = ({ tt, ht, bd, codes = [], bdcFrom = null }, today) => {
    const lowIn = (perfs, get) => { let m = null; for (const [k, p] of Object.entries(perfs || {})) { if (k.slice(0, 10) < today) continue; const v = get(p); if (Number.isFinite(v) && v > 0 && (m == null || v < m)) m = v; } return m; };
    const c = [];
    if (tt) c.push({ v: lowIn((tt.byQty && tt.byQty[2]) || tt.perfs, (p) => p.low), src: "TodayTix" });
    if (ht) c.push({ v: lowIn(ht.perfs, (p) => p.byQty && p.byQty[2]), src: "Hellotickets" });
    if (bd) c.push({ v: lowIn(bd.perfs, (p) => p.low), src: "Broadway Direct" });
    codes.forEach((k) => c.push({ v: k.from, src: `code ${k.code}` }));
    const best = c.filter((x) => x.v != null).sort((a, b) => a.v - b.v)[0];
    return best || (bdcFrom != null ? { v: bdcFrom, src: "Broadway.com (listed)" } : null);
  };

  // "Sold on" filter: does seller v sell this show? facts = what we know about the show.
  const sellsOn = (v, f) => v === "TodayTix" ? !!(f.tt || f.todaytixUrl)
    : v === "Broadway.com" ? !!(f.onSale && f.bdcUrl && f.bdcFrom != null)
    : v === "Hellotickets" ? !!f.ht
    : v === "TKTS" ? !!f.tkts
    : v === "Broadway Direct" ? f.official === v || !!f.bd
    : f.official === v;

  // Price graph days: drop the trailing days we have no prices for yet.
  const trimDays = (days) => { const d = days.slice(); while (d.length && d[d.length - 1].v == null) d.pop(); return d; };
  // The price graph's days: start at the first day with a price (a later show's first weeks, not an
  // empty stretch from today), take up to n days, and drop empty days at the end.
  const graphDays = (days, n = 28) => { const i = days.findIndex((d) => d.v != null); return i < 0 ? [] : trimDays(days.slice(i, i + n)); };

  // What the "buy now or wait" line says. daysUntil = days from today to the performance.
  const adviceText = (ad, daysUntil, today) => {
    if (daysUntil < 2) return { cls: "none", title: daysUntil <= 0 ? "Tonight" : "Tomorrow", body: "Too close to forecast. Same-day deals: TKTS, rush, and lotteries." };
    if (!ad || !ad.verdict) return { cls: "none", title: "Buy now or wait?", body: `We're still collecting this show's price history (${ad ? ad.n : 0} of 4 performances needed). Check back in a few days.` };
    const body = ad.verdict === "buy" ? `For this show, prices have usually gone up about ${ad.pct}% in the last week before a performance.`
      : ad.verdict === "wait" ? `For this show, prices have usually dropped about ${-ad.pct}% by the day of the show. Check TodayTix, TKTS, and rush that day.`
      : "For this show, prices have usually stayed about the same in the last week.";
    const note = `Early read from ${ad.n} recent performances since Dec 18, not a guarantee${today <= "2027-01-12" ? ". Most of these were holiday weeks, when prices run high, so this may change after New Year's" : ""}.`;
    return { cls: ad.verdict, title: { buy: "Buy now", wait: "Waiting may pay off", steady: "No rush" }[ad.verdict], body, note };
  };

  // Who sells a theater's tickets first-hand. Shubert houses → Telecharge; Nederlander → Broadway Direct;
  // ATG (incl. the five ex-Jujamcyn houses) → ATG Tickets; Disney's New Amsterdam → Ticketmaster;
  // Roundabout's Stephen Sondheim rentals → Criterion Ticketing (Roundabout's own system, 2022);
  // nonprofits sell through their own sites. Names are matched loosely (case, periods, a leading
  // "The", and a missing first name), so "Schoenfeld Theatre" and "Samuel J Friedman" still match.
  // Order matters: "New York City Center Stage" (MTC) is checked before "New York City Center".
  const OFFICIAL_BY_THEATER = {
    Telecharge: ["Ambassador", "Ethel Barrymore", "Belasco", "Booth", "Broadhurst", "Broadway Theatre", "John Golden", "Golden Theatre", "Imperial",
      "Bernard B. Jacobs", "Jacobs Theatre", "Longacre", "Lyceum", "Majestic", "Music Box", "Gerald Schoenfeld", "Schoenfeld", "Shubert Theatre",
      "Winter Garden", "James Earl Jones", "Circle in the Square", "New World Stages", "Stage 42", "Westside Theatre"],
    "Broadway Direct": ["Lena Horne", "Gershwin", "Lunt-Fontanne", "Marquis", "Minskoff", "Nederlander Theatre", "Neil Simon", "Palace", "Richard Rodgers"],
    "ATG Tickets": ["Hudson Theatre", "Lyric Theatre", "Al Hirschfeld", "August Wilson", "Eugene O'Neill", "St. James", "Walter Kerr"],
    Ticketmaster: ["New Amsterdam"],
    "Criterion Ticketing": ["Stephen Sondheim"],
    Roundabout: ["American Airlines", "Studio 54", "Todd Haimes", "Laura Pels"],
    "Lincoln Center Theater": ["Vivian Beaumont", "Mitzi E. Newhouse", "Claire Tow"],
    "Manhattan Theatre Club": ["Samuel J. Friedman", "Friedman Theatre", "New York City Center Stage"],
    "Second Stage": ["Hayes Theat", "Tony Kiser"],
    "New York City Center": ["New York City Center"],
    "The Shed": ["The Shed"],
    "The Met": ["Metropolitan Opera House"],
    "NYC Ballet": ["David H. Koch"],
  };
  const normTheater = (t) => String(t).toLowerCase().replace(/[.’']/g, "").replace(/\s+/g, " ").trim().replace(/^the /, "");
  const officialFor = (theater, map = OFFICIAL_BY_THEATER) => {
    if (!theater) return "Box office";
    const t = normTheater(theater);
    for (const [seller, list] of Object.entries(map)) if (list.some((n) => t.startsWith(normTheater(n)))) return seller;
    return "Box office";
  };
  // Show-page listings split into the show's official sellers (its own ticketing, online or at the
  // box office, and codes redeemed there) and everyone else (apps, ticket sites, resale, TKTS, lotteries).
  const isOfficialOffer = (o) => !!(o && (o.officialRow || o.boxOffice || o.tag === "official"));
  const splitOfficial = (items, pick = (x) => x) => {
    const official = [], other = [];
    items.forEach((x) => (isOfficialOffer(pick(x)) ? official : other).push(x));
    return { official, other };
  };

  // A TKTS listing seen on `seen` (YYYY-MM-DD) can't be this show if its first performance is later:
  // TKTS only sells today's (and next-day matinee) seats, so it's another production with the same name.
  const tktsDateOk = (firstPerf, seen) => !firstPerf || !seen || seen >= firstPerf;

  // Openings-and-closings calendar. Each show gives up to three dated events: first preview, opening
  // night, and final performance. Only exact days are placed on the grid; a month-only date ("March
  // 2027") goes in that month's "date not set" list. Estimated previews (28 days before opening) are
  // skipped. `shows` = [{ slug, title, scene, previews, opening, closing }] with each date as
  // { iso: "YYYY-MM-DD", precision: "day"|"month"|"year", assumed? }. `from`/`to` = "YYYY-MM-DD".
  const CAL_KINDS = ["previews", "opening", "closing"];
  function calendarEvents(shows, from, to) {
    const out = [];
    for (const s of shows) for (const kind of CAL_KINDS) {
      const d = s[kind];
      if (!d || !d.iso || d.assumed || d.precision === "year") continue;
      const month = d.iso.slice(0, 7);
      if (month < from.slice(0, 7) || month > to.slice(0, 7)) continue;
      if (d.precision === "day" && (d.iso < from || d.iso > to)) continue;
      // previews that start on opening night (common for opera, ballet and one-night events) → opening only
      if (kind === "previews" && s.opening && s.opening.iso === d.iso) continue;
      out.push({ date: d.precision === "day" ? d.iso : null, month, kind, slug: s.slug, title: s.title, scene: s.scene });
    }
    const order = { opening: 0, previews: 1, closing: 2 };
    return out.sort((a, b) => (a.date || a.month + "-99").localeCompare(b.date || b.month + "-99") || order[a.kind] - order[b.kind] || a.title.localeCompare(b.title));
  }
  // Month grid: weeks (Sun–Sat) of { iso, inMonth, events } for "YYYY-MM".
  function monthGrid(month, events) {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)), start = new Date(first.getTime() - first.getUTCDay() * 864e5);
    const byDay = {};
    for (const e of events) if (e.date) (byDay[e.date] ??= []).push(e);
    const weeks = [];
    for (let d = start; ; ) {
      const week = [];
      for (let i = 0; i < 7; i++, d = new Date(d.getTime() + 864e5)) {
        const iso = d.toISOString().slice(0, 10);
        week.push({ iso, inMonth: iso.slice(0, 7) === month, events: byDay[iso] || [] });
      }
      weeks.push(week);
      if (d.toISOString().slice(0, 7) !== month) break;
    }
    return weeks;
  }

  // The two headed groups on a show page. Each holds its sellers with live prices first, then its
  // sellers without (shown as "price not available"), so a show whose official seller has no live
  // price still gets an "Official sellers" group. Empty groups are dropped.
  function sellerSections(liveGroups, naOffers, pick = (x) => x) {
    const live = splitOfficial(liveGroups, pick), na = splitOfficial(naOffers);
    return [
      { key: "official", live: live.official, na: na.official },
      { key: "third", live: live.other, na: na.other },
    ].filter((s) => s.live.length || s.na.length);
  }

  // Broadway.com's per-performance prices are "as listed", not all-in, so the price graph and the
  // low/typical/high rating only use them for a show with no all-in seller at all (TodayTix,
  // Hellotickets, Broadway Direct); mixing the two would make fee-free listings look like bargains.
  // perf.calSecs = { orch: { lo, hi }, … }, perf.calFrom = the performance's lowest listed price.
  function bdcFallback(showHasAllIn, perf) {
    if (showHasAllIn || !perf) return null;
    const secs = {};
    for (const [id, v] of Object.entries(perf.calSecs || {})) if (v && Number.isFinite(v.lo) && v.lo > 0) secs[id] = v.lo;
    const vals = Object.values(secs);
    const low = vals.length ? Math.min(...vals) : Number.isFinite(perf.calFrom) && perf.calFrom > 0 ? perf.calFrom : null;
    return low == null ? null : { low, secs };
  }

  // How many distinct days in [from, to] have an all-in price for some performance, across sellers
  // (keys are "YYYY-MM-DD h:mm PM"). The price graph needs 5 days, so fewer → Broadway.com's listed
  // prices are used for the whole show instead (see bdcFallback).
  const MIN_ALLIN_PERFS = 5;
  function allInCount(keyLists, from, to) {
    const seen = new Set();
    for (const keys of keyLists) for (const k of keys || []) { const d = String(k).slice(0, 10); if (d >= from && d <= to) seen.add(d); }
    return seen.size;
  }

  const lib = { bdFee, ttNoPriceText, mergeRunDates, sgSameShow, priceLevel, historyChart, buyAdvice, cardFrom, sellsOn, trimDays, graphDays, adviceText, OFFICIAL_BY_THEATER, officialFor, isOfficialOffer, splitOfficial, tktsDateOk, calendarEvents, monthGrid, sellerSections, bdcFallback, levelOf, allInCount, MIN_ALLIN_PERFS };
  if (typeof module !== "undefined" && module.exports) module.exports = lib;
  else root.TM_LIB = lib;
})(typeof window !== "undefined" ? window : this);
