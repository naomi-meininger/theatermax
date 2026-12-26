// Price history helpers, kept here so tests can import them.
//
// A snapshot is one day's cheapest price per ticket for each performance, from each seller we get
// live prices from: TodayTix (tt) and Hellotickets (ht) for 2 seats together, Broadway Direct (bd),
// all with fees included, and Broadway.com's lowest listed price (bdc, as listed).
// History per show: { perfKey: [[snapshotDay, tt, ht, bd, bdc], ...] } with null where a seller had none.
export const SELLERS = ["tt", "ht", "bd", "bdc"];
const r = (x) => (Number.isFinite(+x) && +x > 0 ? Math.round(+x) : null);

export function snapshotFrom({ tt, ht, bd, sched }) {
  const out = {};
  const put = (slug, key, seller, v) => { v = r(v); if (v == null) return; ((out[slug] ||= {})[key] ||= {})[seller] = v; };
  for (const [slug, s] of Object.entries((tt && tt.shows) || {})) {
    const perfs = (s.byQty && s.byQty[2]) || s.perfs || {};
    for (const [k, p] of Object.entries(perfs)) put(slug, k, "tt", p.low);
  }
  for (const [slug, s] of Object.entries((ht && ht.shows) || {}))
    for (const [k, p] of Object.entries(s.perfs || {})) put(slug, k, "ht", p.byQty && p.byQty[2]);
  for (const [slug, s] of Object.entries((bd && bd.shows) || {}))
    for (const [k, p] of Object.entries(s.perfs || {})) put(slug, k, "bd", p.low);
  for (const [slug, s] of Object.entries((sched && sched.shows) || {}))
    for (const [day, list] of Object.entries(s.days || {})) for (const p of list || []) put(slug, `${day} ${p.t}`, "bdc", p.from);
  return out;
}

// Cheapest all-in price (TodayTix, Hellotickets, Broadway Direct) in one history row.
export const bestOf = (row) => { const v = [row[1], row[2], row[3]].filter((x) => x != null); return v.length ? Math.min(...v) : null; };

// Add one day's snapshot to one show's history. Keeps performances from `keepFrom` on (so recent
// past performances stay, for learning how prices moved before curtain) and only those within
// `horizonDays` of the snapshot (Broadway.com lists months ahead; far-off dates add little).
export function mergeDay(history, day, snap, { keepFrom, horizonDays = 60 } = {}) {
  const h = { ...(history || {}) };
  const until = addDays(day, horizonDays);
  for (const [key, p] of Object.entries(snap || {})) {
    const perfDay = key.slice(0, 10);
    if (perfDay < day || perfDay > until) continue;
    const rows = (h[key] || []).filter((x) => x[0] !== day);
    rows.push([day, ...SELLERS.map((s) => p[s] ?? null)]);
    rows.sort((a, b) => a[0].localeCompare(b[0]));
    h[key] = rows;
  }
  if (keepFrom) for (const key of Object.keys(h)) if (key.slice(0, 10) < keepFrom) delete h[key];
  return h;
}

// Is this performance's price low, typical, or high for the show? Compares it with the show's
// other performances (their current best prices). Needs at least 5 to compare.
export function priceLevel(price, others) {
  const v = others.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!Number.isFinite(price) || v.length < 5) return null;
  const q = (f) => { const i = (v.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i); return v[lo] + (v[hi] - v[lo]) * (i - lo); };
  const p25 = Math.round(q(0.25)), p75 = Math.round(q(0.75));
  return { level: price <= p25 ? "low" : price >= p75 ? "high" : "typical", p25, p75, n: v.length, min: v[0], max: v[v.length - 1] };
}

export const addDays = (isoDay, n) => { const d = new Date(isoDay + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
