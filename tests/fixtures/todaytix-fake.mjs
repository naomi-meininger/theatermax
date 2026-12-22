// A stand-in for TodayTix's MCP server, for tests. Every show is found; every date has one
// 7 PM performance with a price, except that one date (3 days from today) is always skipped.
const nyToday = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const next = (d, n = 1) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const SKIPPED = next(nyToday, 3);
export async function callTool(name, args) {
  if (name === "search_shows") return { results: [{ id: 1, name: args.query, url: "https://www.todaytix.com/x" }] };
  if (name === "compare_prices") {
    const results = [], notSearched = [];
    for (let d = args.startDate; d <= args.endDate; d = next(d)) {
      if (d === SKIPPED) notSearched.push(d);
      else results.push({ date: d, time: "1900", cheapest: 50 + args.quantity, sections: [{ name: "ORCH", cheapest: 90 }] });
    }
    return { results, performancesNotSearched: notSearched };
  }
  throw new Error(`fake TodayTix: no tool ${name}`);
}
